import { getPointRecords } from '../../api/points'
import { ensureSessionOnShow } from '../../utils/auth-guard'

Page({
  data: {
    loading: true,
    textDump: '',
  },

  onLoad() {
    ensureSessionOnShow().then((ok) => {
      if (ok) this.load()
    })
  },

  async load() {
    try {
      const res = await getPointRecords(1, 30)
      this.setData({
        loading: false,
        textDump: JSON.stringify(res, null, 2),
      })
    } catch (e) {
      this.setData({
        loading: false,
        textDump: e instanceof Error ? e.message : '加载失败',
      })
    }
  },
})
