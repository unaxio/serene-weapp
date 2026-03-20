import { rootTabStore } from '../../stores/rootTab'
import { ensureSessionOnShow } from '../../utils/auth-guard'
import { getTaskList } from '../../api/task-list'
import { printError } from '../../utils/common'

Page({
  data: {
    loading: true,
    error: '',
    tasks: [] as Record<string, unknown>[],
  },

  onShow() {
    rootTabStore.showTabs()
    ensureSessionOnShow().then((ok) => {
      if (ok) this.loadTasks()
    })
  },

  async loadTasks() {
    this.setData({ loading: true, error: '' })
    try {
      const res = (await getTaskList()) as Record<string, unknown>
      let list: Record<string, unknown>[] = []
      const d = res.data as unknown
      if (Array.isArray(d)) list = d as Record<string, unknown>[]
      else if (d && typeof d === 'object' && Array.isArray((d as { list?: unknown[] }).list)) {
        list = (d as { list: Record<string, unknown>[] }).list
      }
      this.setData({ tasks: list, loading: false })
    } catch (e) {
      printError('[schedule]', e)
      this.setData({
        loading: false,
        error: e instanceof Error ? e.message : '加载失败',
      })
    }
  },
})
