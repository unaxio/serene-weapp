import { getResourceDetail } from '../../api/resource'
import { getImageUrl, getMediaUrl } from '../../utils/resource'
import { ensureSessionOnShow } from '../../utils/auth-guard'

type PageExt = { innerAudio?: WechatMiniprogram.InnerAudioContext }

type Detail = {
  title?: string
  description?: string
  coverUrl?: string
  coverPath?: string
  mediaUrl?: string
  mediaPath?: string
}

Page({
  data: {
    loading: true,
    error: '',
    title: '',
    description: '',
    cover: '',
    audioUrl: '',
    playing: false,
  },

  onLoad(q: Record<string, string | undefined>) {
    const id = q.id
    if (!id) {
      this.setData({ loading: false, error: '缺少资源 ID' })
      return
    }
    ensureSessionOnShow().then((ok) => {
      if (ok) this.load(id)
    })
  },

  onUnload() {
    const ext = this as unknown as PageExt
    ext.innerAudio?.stop()
    ext.innerAudio?.destroy()
    ext.innerAudio = undefined
  },

  async load(id: string) {
    try {
      const raw = await getResourceDetail(id, { long: true })
      const res = raw as { data?: Detail } & Detail
      const d = res.data || res
      let cover = ''
      if (d.coverUrl) cover = d.coverUrl.startsWith('http') ? d.coverUrl : getImageUrl(d.coverUrl)
      else if (d.coverPath) cover = getImageUrl(d.coverPath)
      let audioUrl = ''
      if (d.mediaUrl) audioUrl = d.mediaUrl.startsWith('http') ? d.mediaUrl : getMediaUrl(d.mediaUrl)
      else if (d.mediaPath) audioUrl = getMediaUrl(d.mediaPath)
      this.setData({
        loading: false,
        title: d.title || '资源',
        description: d.description || '',
        cover,
        audioUrl,
      })
    } catch (e) {
      this.setData({
        loading: false,
        error: e instanceof Error ? e.message : '加载失败',
      })
    }
  },

  toggleAudio() {
    const url = this.data.audioUrl
    if (!url) return
    const ext = this as unknown as PageExt
    if (!ext.innerAudio) {
      const ctx = wx.createInnerAudioContext()
      ctx.src = url
      ctx.onEnded(() => this.setData({ playing: false }))
      ext.innerAudio = ctx
    }
    const ctx = ext.innerAudio!
    if (this.data.playing) {
      ctx.pause()
      this.setData({ playing: false })
    } else {
      ctx.play()
      this.setData({ playing: true })
    }
  },
})
