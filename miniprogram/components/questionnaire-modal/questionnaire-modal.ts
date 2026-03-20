import { onboardingQuestionnaire } from '../../data/onboarding'

type Q = (typeof onboardingQuestionnaire)['questions'][0]

Component({
  properties: {
    visible: { type: Boolean, value: false },
  },

  data: {
    currentIndex: 0,
    dots: [] as number[],
    currentQuestion: null as Q | null,
    isLast: false,
    canNext: false,
    /** optionId -> true */
    selectedMap: {} as Record<string, boolean>,
    /** questionId -> selected option ids */
    answers: {} as Record<string, string[]>,
  },

  lifetimes: {
    attached() {
      const n = onboardingQuestionnaire.questions.length
      this.setData({ dots: Array.from({ length: n }, (_, i) => i) })
    },
  },

  observers: {
    visible(v: boolean) {
      if (v) {
        this.setData({
          currentIndex: 0,
          selectedMap: {},
          answers: {},
        })
        this.refreshQuestion()
      }
    },
    currentIndex() {
      this.refreshQuestion()
    },
  },

  methods: {
    refreshQuestion() {
      const i = this.data.currentIndex
      const q = onboardingQuestionnaire.questions[i]
      const isLast = i === onboardingQuestionnaire.questions.length - 1
      const selected = this.data.answers[q?.id || ''] || []
      const selectedMap: Record<string, boolean> = {}
      selected.forEach((id) => {
        selectedMap[id] = true
      })
      let canNext = false
      if (q) {
        if (q.type === 'single') canNext = selected.length === 1
        else canNext = selected.length > 0
      }
      this.setData({
        currentQuestion: q || null,
        isLast,
        selectedMap,
        canNext,
      })
    },

    onBack() {
      if (this.data.currentIndex <= 0) return
      this.setData({ currentIndex: this.data.currentIndex - 1 })
    },

    onToggleOption(e: WechatMiniprogram.TouchEvent) {
      const id = (e.currentTarget.dataset as { id?: string }).id
      if (!id || !this.data.currentQuestion) return
      const qid = this.data.currentQuestion.id
      const q = this.data.currentQuestion
      const prev = { ...(this.data.answers[qid] ? { [qid]: [...this.data.answers[qid]] } : {}) }
      let next = [...(prev[qid] || [])]
      if (q.type === 'single') {
        next = [id]
      } else {
        const idx = next.indexOf(id)
        if (idx >= 0) next.splice(idx, 1)
        else next.push(id)
      }
      const answers = { ...this.data.answers, [qid]: next }
      this.setData({ answers })
      this.refreshQuestion()
    },

    onNext() {
      if (!this.data.canNext) return
      if (this.data.isLast) {
        const out: Record<string, string[]> = {}
        Object.keys(this.data.answers).forEach((k) => {
          out[k] = [...this.data.answers[k]]
        })
        this.triggerEvent('complete', { answers: out })
        return
      }
      this.setData({ currentIndex: this.data.currentIndex + 1 })
    },
  },
})
