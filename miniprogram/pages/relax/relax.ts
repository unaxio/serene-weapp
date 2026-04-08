import { rootTabStore } from '../../stores/rootTab'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { getTag1List } from '../../api/tag'
import { getResourceList } from '../../api/resource'
import { getImageUrl } from '../../utils/resource'
import { printError } from '../../utils/common'
import { isRestoreOfflineLoginOnly, openPhoneGuardPromise } from '../../utils/phone-guard'
import { openVipGuardPromise } from '../../utils/vip-guard'
import { defaultShareAppMessage } from '../../utils/default-share-app-message'

type Tag2 = { id: string; name: string }
type Tag1 = { name: string; tag2List: Tag2[] }
type Resource = {
  id: string
  title?: string
  tagLevel2Id?: string
  coverPath?: string
  mediaDuration?: number
  _cover?: string
  _durationText?: string
}

function durationLabel(r: Resource): string {
  if (r.mediaDuration != null && r.mediaDuration > 0) {
    return `${Math.ceil(r.mediaDuration / 60)}分钟`
  }
  return '未知'
}

Page({
  data: {
    isLoading: true,
    errorMessage: '',
    primaryTitles: ['音疗', '冥想'],
    primaryIcons: ['/assets/images/i_relax_music.png', '/assets/images/i_relax_meditation.png'],
    activePrimary: 0,
    selectedTag2Id: null as string | null,
    tag1List: [] as Tag1[],
    allResources: [] as Resource[],
    currentTag2List: [] as Tag2[],
    filteredResources: [] as Resource[],
    showPhoneBindSheet: false,
    phoneBindRestoreOfflineOnly: false,
  },

  onShareAppMessage() {
    return defaultShareAppMessage()
  },

  onShow() {
    rootTabStore.showTabs()
    ensureSessionOnShow().then((ok) => {
      if (ok && this.data.tag1List.length === 0) this.loadData()
      else if (ok) this.recompute()
    })
  },

  coverOf(r: Resource): string {
    if (r.coverPath) return getImageUrl(r.coverPath)
    return '/assets/images/item_sample.png'
  },

  async loadData() {
    this.setData({ isLoading: true, errorMessage: '' })
    try {
      const [tag1Response, resourceResponse] = await Promise.all([getTag1List(), getResourceList()])
      const tagRaw = tag1Response as { data?: Tag1[] }
      const resRaw = resourceResponse as { data?: { items?: Resource[] } }
      const tag1List = tagRaw.data || []
      const items = (resRaw.data && resRaw.data.items) || []
      const allResources = items.map((r) => ({
        ...r,
        _cover: this.coverOf(r),
        _durationText: durationLabel(r),
      }))
      this.setData({ tag1List, allResources, isLoading: false }, () => this.recompute())
    } catch (e) {
      printError('[relax]', e)
      this.setData({
        isLoading: false,
        errorMessage: e instanceof Error ? e.message : '加载失败',
      })
    }
  },

  recompute() {
    const { tag1List, primaryTitles, activePrimary, allResources, selectedTag2Id } = this.data
    const uiTag1Name = primaryTitles[activePrimary]
    const matched = tag1List.find((t) => t.name === uiTag1Name)
    const currentTag2List = matched?.tag2List || []
    let filtered: Resource[] = []
    if (matched && matched.tag2List.length) {
      if (selectedTag2Id === null) {
        const tag2Ids = new Set(matched.tag2List.map((t) => t.id))
        filtered = allResources.filter((r) => r.tagLevel2Id && tag2Ids.has(r.tagLevel2Id))
      } else {
        filtered = allResources.filter((r) => r.tagLevel2Id === selectedTag2Id)
      }
    }
    filtered = filtered.map((r) => ({
      ...r,
      _cover: this.coverOf(r),
      _durationText: durationLabel(r),
    }))
    this.setData({ currentTag2List, filteredResources: filtered })
  },

  onPrimaryTap(e: WechatMiniprogram.TouchEvent) {
    const index = Number((e.currentTarget.dataset as { index?: string }).index || 0)
    this.setData({ activePrimary: index, selectedTag2Id: null }, () => this.recompute())
  },

  onSecondaryTap(e: WechatMiniprogram.TouchEvent) {
    const ds = e.currentTarget.dataset as { all?: string; id?: string }
    if (ds.all) this.setData({ selectedTag2Id: null }, () => this.recompute())
    else this.setData({ selectedTag2Id: ds.id || null }, () => this.recompute())
  },

  onPhoneBindSheetClose() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
  },

  onPhoneBindSheetBound() {
    this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
  },

  async onResourceTap(e: WechatMiniprogram.TouchEvent) {
    const id = (e.currentTarget.dataset as { id?: string }).id
    if (!id) return
    const ok = await openPhoneGuardPromise(
      () =>
        this.setData({
          showPhoneBindSheet: true,
          phoneBindRestoreOfflineOnly: isRestoreOfflineLoginOnly(),
        }),
      () => this.setData({ showPhoneBindSheet: false, phoneBindRestoreOfflineOnly: false })
    )
    if (!ok) return
    const vipOk = await openVipGuardPromise({
      content: '疗愈内容需开通会员后方可收听，请先兑换会员码。',
    })
    if (!vipOk) return
    wx.navigateTo({ url: `/pages/relax-detail/relax-detail?id=${encodeURIComponent(id)}` })
  },
})
