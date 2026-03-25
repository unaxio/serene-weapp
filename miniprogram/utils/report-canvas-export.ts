/**
 * 将报告页数据绘制到 type="2d" 的离屏 canvas，导出 PNG。
 * 头像使用页面 data.displayAvatarUrl（与 report-detail 一致），加载失败时回退灰色圆。
 */
import type { WordCloudItem } from './word-cloud'

export type ReportCanvasLabels = {
  title: string
  subtitle: string
  chatPrefix: string
  durationPrefix: string
  minutesSuffix: string
  behaviorTitle: string
  cognitionTitle: string
}

export type ReportCanvasPageData = {
  labels: ReportCanvasLabels
  conversationCount: number
  durationMinutes: number
  displayValue: string
  displayValueClass: string
  keywordTitle: string
  noKeywordsText: string
  hasKeywordCloud: boolean
  wordCloudItems: WordCloudItem[]
  wordCloudBoxHeight: number
  showSummaryNormal: boolean
  summaryText: string
  showSummaryMulti: boolean
  summaryBlocks: { title: string; text: string }[]
  customSummaries: { title: string; content: string }[]
  showRecommendations: boolean
  summaryPanelTitle: string
  recTitle: string
  cognitionLines: string[]
  behaviorLines: string[]
  /** 与报告页一致：userInfo.avatarUrl 或默认本地图 */
  displayAvatarUrl: string
}

const C = {
  /** 整页铺底，与 .report-page 一致 */
  pageBg: '#F5F7FA',
  card: '#ffffff',
  /** 与页面 title-badge rgba(237,238,253,0.62) 一致 */
  badgeBg: 'rgba(237, 238, 253, 0.62)',
  text: '#1d2129',
  sub: '#4e5969',
  score: '#355aff',
  hl: '#355aff',
  bar: '#21b7ff',
  innerBg: '#f5f7fa',
}

function rs(rpx: number, W: number): number {
  return (rpx * W) / 750
}

function scoreTitleRpx(displayValueClass: string): number {
  if (displayValueClass.indexOf('vlong') >= 0) return 36
  if (displayValueClass.indexOf('long') >= 0) return 48
  if (displayValueClass.indexOf('medium') >= 0) return 60
  return 72
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = []
  const parts = text.split(/\n/)
  for (const para of parts) {
    if (!para) {
      lines.push('')
      continue
    }
    let line = ''
    for (let i = 0; i < para.length; i++) {
      const ch = para[i]!
      const t = line + ch
      if (ctx.measureText(t).width > maxW && line) {
        lines.push(line)
        line = ch
      } else {
        line = t
      }
    }
    if (line) lines.push(line)
  }
  return lines
}

function textBlockHeight(lines: string[], lineHeight: number): number {
  return Math.max(1, lines.length) * lineHeight
}

/** 与 image mode="aspectFill" 一致：铺满 dst，居中裁剪 */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: WechatMiniprogram.Image,
  dx: number,
  dy: number,
  dW: number,
  dH: number
) {
  const iw = img.width
  const ih = img.height
  if (!iw || !ih) return
  const scale = Math.max(dW / iw, dH / ih)
  const dw = iw * scale
  const dh = ih * scale
  const ox = dx + (dW - dw) / 2
  const oy = dy + (dH - dh) / 2
  ctx.drawImage(img as unknown as CanvasImageSource, 0, 0, iw, ih, ox, oy, dw, dh)
}

function loadCanvasImage(canvas: WechatMiniprogram.Canvas, src: string): Promise<WechatMiniprogram.Image | null> {
  return new Promise((resolve) => {
    const img = canvas.createImage()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** mode="aspectFit"：完整放入框内，居中 */
function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: WechatMiniprogram.Image,
  dx: number,
  dy: number,
  dW: number,
  dH: number
) {
  const iw = img.width
  const ih = img.height
  if (!iw || !ih) return
  const scale = Math.min(dW / iw, dH / ih)
  const dw = iw * scale
  const dh = ih * scale
  const ox = dx + (dW - dw) / 2
  const oy = dy + (dH - dh) / 2
  ctx.drawImage(img as unknown as CanvasImageSource, 0, 0, iw, ih, ox, oy, dw, dh)
}

/**
 * 与 report-detail.wxss 一致。
 * Vue：.decoration-image 128×128px 正方形容器、right:16px、bottom:-20px（→ 256rpx、32rpx、-40rpx）
 */
function overviewLayoutPx(W: number, cw: number) {
  const padL = rs(8, W)
  const logoInsetR = rs(8, W)
  const decorationInsetR = rs(32, W)
  const logoW = rs(256, W)
  const logoH = rs(52, W)
  const decorSize = rs(256, W)
  const decorBottomOutset = rs(40, W)
  const padR = Math.max(logoW + logoInsetR, decorSize + decorationInsetR) + rs(16, W)
  const contentMaxW = Math.max(rs(120, W), cw - padL - padR)
  return {
    padL,
    padR,
    logoInsetR,
    decorationInsetR,
    logoW,
    logoH,
    decorSize,
    decorBottomOutset,
    contentMaxW,
  }
}

function measureTitleBadgeWidthPx(ctx: CanvasRenderingContext2D, title: string, W: number, maxW: number): number {
  const padL = rs(12, W)
  const padR = rs(42, W)
  const avatarOuter = rs(56, W) + rs(8, W)
  ctx.font = `500 ${rs(28, W)}px sans-serif`
  const tw = ctx.measureText(title).width
  const raw = padL + avatarOuter + rs(12, W) + tw + padR
  return Math.min(Math.max(raw, rs(120, W)), maxW)
}

type ReportExportImages = {
  bg: WechatMiniprogram.Image | null
  logoH: WechatMiniprogram.Image | null
  aiReport: WechatMiniprogram.Image | null
  recIconCog: WechatMiniprogram.Image | null
  recIconBeh: WechatMiniprogram.Image | null
  avatar: WechatMiniprogram.Image | null
}

const REPORT_ASSET = {
  bg: '/assets/images/content_bg.png',
  logoH: '/assets/images/logo-h.png',
  aiReport: '/assets/images/ai_report.png',
  recCog: '/assets/images/icon_task_chat.png',
  recBeh: '/assets/images/icon_task_custom.png',
} as const

const DEFAULT_EXPORT_AVATAR = '/assets/images/default_avatar.png'

function loadReportExportImages(
  node: WechatMiniprogram.Canvas,
  avatarSrc: string
): Promise<ReportExportImages> {
  const src = (avatarSrc || '').trim() || DEFAULT_EXPORT_AVATAR
  return Promise.all([
    loadCanvasImage(node, REPORT_ASSET.bg),
    loadCanvasImage(node, REPORT_ASSET.logoH),
    loadCanvasImage(node, REPORT_ASSET.aiReport),
    loadCanvasImage(node, REPORT_ASSET.recCog),
    loadCanvasImage(node, REPORT_ASSET.recBeh),
    loadCanvasImage(node, src),
  ]).then(([bg, logoH, aiReport, recIconCog, recIconBeh, avatar]) => ({
    bg,
    logoH,
    aiReport,
    recIconCog,
    recIconBeh,
    avatar,
  }))
}

type PageLike = WechatMiniprogram.Page.Instance<WechatMiniprogram.IAnyObject, WechatMiniprogram.IAnyObject>

/** 微信小程序 Canvas 单边最大像素（超出会抛 set height out of range） */
const CANVAS_MAX_EDGE_PX = 16384

/**
 * 与 drawReportContent 相同的纵向排版，仅累加高度；需要 ctx 做 measureText / wrapLines。
 */
function measureReportBottomY(ctx: CanvasRenderingContext2D, data: ReportCanvasPageData, W: number): number {
  const side = rs(24, W)
  const cw = W - side * 2
  const innerW = cw - rs(32, W) * 2
  let y = side

  const addPanel = (panelH: number) => {
    y += panelH + rs(24, W)
  }

  y += rs(8, W)
  y += rs(72, W) + rs(20, W)
  y += rs(28, W) + rs(8, W)
  if (data.displayValue) {
    const fs = rs(scoreTitleRpx(data.displayValueClass), W)
    y += fs * 1.15 + rs(16, W)
  }
  y += rs(24, W) * 1.5
  y += rs(16, W)

  const kwInnerH = data.hasKeywordCloud ? rs(data.wordCloudBoxHeight, W) : rs(120, W)
  const kwPanelH = rs(32, W) + rs(24, W) + kwInnerH + rs(32, W)
  addPanel(kwPanelH)

  const lineH = rs(28, W) * 1.6

  const measureTextPanelBody = (body: string) => {
    ctx.font = `${rs(28, W)}px sans-serif`
    const bodyLines = wrapLines(ctx, body, innerW - rs(32, W) * 2)
    const bodyBoxH = textBlockHeight(bodyLines, lineH) + rs(32, W) * 2
    const headH = rs(28, W) + rs(24, W)
    // panel：上 padding 32 + 内容 + 下 padding 32（与 report-detail.wxss .panel 一致）
    addPanel(headH + bodyBoxH + rs(32, W) * 2)
  }

  if (data.showSummaryNormal) {
    measureTextPanelBody(data.summaryText)
  }

  if (data.showSummaryMulti) {
    for (const b of data.summaryBlocks) {
      ctx.font = `${rs(28, W)}px sans-serif`
      const bodyLines = wrapLines(ctx, b.text, innerW - rs(48, W))
      const blockInnerH = rs(28, W) + rs(8, W) + textBlockHeight(bodyLines, lineH) + rs(16, W) * 2
      const headH = rs(28, W) + rs(24, W)
      addPanel(headH + blockInnerH + rs(32, W) * 2)
    }
  }

  for (const c of data.customSummaries) {
    measureTextPanelBody(c.content)
  }

  if (data.showRecommendations) {
    ctx.font = `${rs(28, W)}px sans-serif`
    const cogLines: string[] = []
    for (const l of data.cognitionLines) {
      for (const ln of wrapLines(ctx, l, innerW - rs(32, W))) cogLines.push(ln)
    }
    const behLines: string[] = []
    for (const l of data.behaviorLines) {
      for (const ln of wrapLines(ctx, l, innerW - rs(32, W))) behLines.push(ln)
    }
    const headH = rs(28, W) + rs(24, W)
    const cardGap = rs(16, W)
    const recCardPadY = rs(20, W)
    const recHeadRowH = rs(32, W)
    const recHeadMarginBottom = rs(20, W)
    const card1H =
      recCardPadY + recHeadRowH + recHeadMarginBottom + textBlockHeight(cogLines, lineH) + recCardPadY
    const card2H =
      recCardPadY + recHeadRowH + recHeadMarginBottom + textBlockHeight(behLines, lineH) + recCardPadY
    addPanel(headH + card1H + cardGap + card2H + rs(32, W) * 2)
  }

  return y + side
}

/** 绘制报告，返回内容底部 y；bgLogicalH 为背景铺色高度（逻辑 px） */
function drawReportContent(
  ctx: CanvasRenderingContext2D,
  data: ReportCanvasPageData,
  W: number,
  bgLogicalH: number,
  images: ReportExportImages
): number {
  const side = rs(24, W)
  const cw = W - side * 2
  const innerW = cw - rs(32, W) * 2
  let y = side

  const drawWhitePanel = (panelH: number, inner: (ix: number, iy: number, iw: number, ih: number) => void) => {
    const x = side
    const w = cw
    ctx.fillStyle = C.card
    roundRectPath(ctx, x, y, w, panelH, rs(16, W))
    ctx.fill()
    const pp = rs(32, W)
    inner(x + pp, y + pp, w - pp * 2, panelH - pp * 2)
    y += panelH + rs(24, W)
  }

  ctx.fillStyle = C.pageBg
  ctx.fillRect(0, 0, W, bgLogicalH)
  const bgImage = images.bg
  if (bgImage && bgImage.width > 0 && bgImage.height > 0) {
    drawImageCover(ctx, bgImage, 0, 0, W, bgLogicalH)
  }

  y += rs(8, W)
  const ov = overviewLayoutPx(W, cw)
  const oxl = side + ov.padL
  const overviewY0 = y
  const badgeH = rs(72, W)
  ctx.font = `500 ${rs(28, W)}px sans-serif`
  const badgeW = measureTitleBadgeWidthPx(ctx, data.labels.title, W, ov.contentMaxW)

  ctx.fillStyle = C.badgeBg
  roundRectPath(ctx, oxl, overviewY0, badgeW, badgeH, badgeH / 2)
  ctx.fill()
  const avR = rs(28, W)
  const avCx = oxl + rs(12, W) + avR
  const avCy = overviewY0 + badgeH / 2
  const avBox = avR * 2
  const avLeft = avCx - avR
  const avTop = avCy - avR
  ctx.save()
  ctx.beginPath()
  ctx.arc(avCx, avCy, avR, 0, Math.PI * 2)
  ctx.clip()
  if (images.avatar && images.avatar.width > 0) {
    drawImageCover(ctx, images.avatar, avLeft, avTop, avBox, avBox)
  } else {
    ctx.fillStyle = '#e8eaf0'
    ctx.fillRect(avLeft, avTop, avBox, avBox)
  }
  ctx.restore()
  ctx.fillStyle = C.text
  ctx.textBaseline = 'middle'
  ctx.save()
  roundRectPath(ctx, oxl, overviewY0, badgeW, badgeH, badgeH / 2)
  ctx.clip()
  ctx.fillText(data.labels.title, oxl + rs(12, W) + avR * 2 + rs(12, W), avCy)
  ctx.restore()

  y = overviewY0 + badgeH + rs(20, W)

  ctx.font = `${rs(28, W)}px sans-serif`
  ctx.fillStyle = C.text
  ctx.textBaseline = 'top'
  ctx.fillText(data.labels.subtitle, oxl, y)
  y += rs(28, W) + rs(8, W)

  if (data.displayValue) {
    const fs = rs(scoreTitleRpx(data.displayValueClass), W)
    ctx.font = `700 ${fs}px sans-serif`
    ctx.fillStyle = C.score
    ctx.fillText(data.displayValue, oxl, y)
    y += fs * 1.15 + rs(16, W)
  }

  ctx.font = `${rs(24, W)}px sans-serif`
  ctx.fillStyle = C.text
  const p0 = data.labels.chatPrefix
  const p1 = String(data.conversationCount)
  const p2 = data.labels.durationPrefix
  const p3 = String(data.durationMinutes)
  const p4 = data.labels.minutesSuffix
  let x0 = oxl
  ctx.fillStyle = C.text
  ctx.fillText(p0, x0, y)
  x0 += ctx.measureText(p0).width
  ctx.fillStyle = C.hl
  ctx.fillText(p1, x0, y)
  x0 += ctx.measureText(p1).width
  ctx.fillStyle = C.text
  ctx.fillText(p2, x0, y)
  x0 += ctx.measureText(p2).width
  ctx.fillStyle = C.hl
  ctx.fillText(p3, x0, y)
  x0 += ctx.measureText(p3).width
  ctx.fillStyle = C.text
  ctx.fillText(p4, x0, y)
  y += rs(24, W) * 1.5
  y += rs(16, W)

  const logoRight = side + cw - ov.logoInsetR
  const logoLeft = logoRight - ov.logoW
  const logoTop = overviewY0 + rs(8, W)
  if (images.logoH && images.logoH.width > 0) {
    drawImageContain(ctx, images.logoH, logoLeft, logoTop, ov.logoW, ov.logoH)
  }
  const decorRight = side + cw - ov.decorationInsetR
  const decorLeft = decorRight - ov.decorSize
  const decorBottomY = y + ov.decorBottomOutset
  const decorTopY = decorBottomY - ov.decorSize
  if (images.aiReport && images.aiReport.width > 0) {
    drawImageContain(ctx, images.aiReport, decorLeft, decorTopY, ov.decorSize, ov.decorSize)
  }

  const kwInnerH = data.hasKeywordCloud ? rs(data.wordCloudBoxHeight, W) : rs(120, W)
  const kwPanelH = rs(32, W) + rs(24, W) + kwInnerH + rs(32, W)
  drawWhitePanel(kwPanelH, (ix, iy, iw) => {
    let ly = iy
    ctx.fillStyle = C.bar
    ctx.fillRect(ix, ly + rs(4, W), rs(8, W), rs(28, W))
    ctx.fillStyle = C.text
    ctx.font = `700 ${rs(28, W)}px sans-serif`
    ctx.textBaseline = 'top'
    ctx.fillText(data.keywordTitle, ix + rs(8, W) + rs(16, W), ly)
    ly += rs(28, W) + rs(24, W)
    if (!data.hasKeywordCloud) {
      ctx.font = `${rs(28, W)}px sans-serif`
      ctx.fillStyle = C.sub
      ctx.textAlign = 'center'
      ctx.fillText(data.noKeywordsText, ix + iw / 2, ly + kwInnerH / 2 - rs(14, W))
      ctx.textAlign = 'left'
    } else {
      for (const witem of data.wordCloudItems) {
        const cx = ix + (witem.left / 100) * iw
        const cy = ly + (witem.top / 100) * kwInnerH
        ctx.font = `600 ${rs(witem.fontSize, W)}px sans-serif`
        ctx.fillStyle = witem.color
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(witem.text, cx, cy)
      }
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
    }
  })

  const lineH = rs(28, W) * 1.6

  const drawTextPanel = (panelTitle: string, body: string) => {
    ctx.font = `${rs(28, W)}px sans-serif`
    const bodyLines = wrapLines(ctx, body, innerW - rs(32, W) * 2)
    const bodyBoxH = textBlockHeight(bodyLines, lineH) + rs(32, W) * 2
    const headH = rs(28, W) + rs(24, W)
    const ph = headH + bodyBoxH + rs(32, W) * 2
    drawWhitePanel(ph, (ix, iy, iw) => {
      let ly = iy
      ctx.fillStyle = C.bar
      ctx.fillRect(ix, ly + rs(4, W), rs(8, W), rs(28, W))
      ctx.fillStyle = C.text
      ctx.font = `700 ${rs(28, W)}px sans-serif`
      ctx.fillText(panelTitle, ix + rs(24, W), ly)
      ly += headH
      roundRectPath(ctx, ix, ly, iw, bodyBoxH, rs(16, W))
      ctx.fillStyle = C.innerBg
      ctx.fill()
      ctx.font = `500 ${rs(28, W)}px sans-serif`
      ctx.fillStyle = C.sub
      let by = ly + rs(32, W)
      for (const ln of bodyLines) {
        ctx.fillText(ln, ix + rs(32, W), by)
        by += lineH
      }
    })
  }

  if (data.showSummaryNormal) {
    drawTextPanel(data.summaryPanelTitle, data.summaryText)
  }

  if (data.showSummaryMulti) {
    for (const b of data.summaryBlocks) {
      ctx.font = `${rs(28, W)}px sans-serif`
      const bodyLines = wrapLines(ctx, b.text, innerW - rs(48, W))
      const blockInnerH = rs(28, W) + rs(8, W) + textBlockHeight(bodyLines, lineH) + rs(16, W) * 2
      const headH = rs(28, W) + rs(24, W)
      const ph = headH + blockInnerH + rs(32, W) * 2
      drawWhitePanel(ph, (ix, iy, iw) => {
        let ly = iy
        ctx.fillStyle = C.bar
        ctx.fillRect(ix, ly + rs(4, W), rs(8, W), rs(28, W))
        ctx.fillStyle = C.text
        ctx.font = `700 ${rs(28, W)}px sans-serif`
        ctx.fillText(data.summaryPanelTitle, ix + rs(24, W), ly)
        ly += headH
        roundRectPath(ctx, ix, ly, iw, blockInnerH, rs(16, W))
        ctx.fillStyle = C.innerBg
        ctx.fill()
        ctx.font = `700 ${rs(28, W)}px sans-serif`
        ctx.fillStyle = C.text
        ctx.fillText(b.title, ix + rs(40, W), ly + rs(16, W))
        ctx.font = `${rs(28, W)}px sans-serif`
        ctx.fillStyle = C.sub
        let by = ly + rs(16, W) + rs(28, W) + rs(8, W)
        for (const ln of bodyLines) {
          ctx.fillText(ln, ix + rs(32, W), by)
          by += lineH
        }
      })
    }
  }

  for (const c of data.customSummaries) {
    drawTextPanel(c.title, c.content)
  }

  if (data.showRecommendations) {
    ctx.font = `${rs(28, W)}px sans-serif`
    const cogLines: string[] = []
    for (const l of data.cognitionLines) {
      for (const ln of wrapLines(ctx, l, innerW - rs(32, W))) cogLines.push(ln)
    }
    const behLines: string[] = []
    for (const l of data.behaviorLines) {
      for (const ln of wrapLines(ctx, l, innerW - rs(32, W))) behLines.push(ln)
    }
    const recHeadH = rs(28, W) + rs(24, W)
    const cardGap = rs(16, W)
    const recCardPadY = rs(20, W)
    const recHeadRowH = rs(32, W)
    const recHeadMarginBottom = rs(20, W)
    const card1H =
      recCardPadY + recHeadRowH + recHeadMarginBottom + textBlockHeight(cogLines, lineH) + recCardPadY
    const card2H =
      recCardPadY + recHeadRowH + recHeadMarginBottom + textBlockHeight(behLines, lineH) + recCardPadY
    const ph = recHeadH + card1H + cardGap + card2H + rs(32, W) * 2
    drawWhitePanel(ph, (ix, iy, iw) => {
      let ly = iy
      ctx.fillStyle = C.bar
      ctx.fillRect(ix, ly + rs(4, W), rs(8, W), rs(28, W))
      ctx.fillStyle = C.text
      ctx.font = `700 ${rs(28, W)}px sans-serif`
      ctx.fillText(data.recTitle, ix + rs(24, W), ly)
      ly += recHeadH

      roundRectPath(ctx, ix, ly, iw, card1H, rs(16, W))
      ctx.fillStyle = C.innerBg
      ctx.fill()
      const recIconS = rs(32, W)
      const recIconLeft = ix + rs(32, W)
      const recIconTop = ly + recCardPadY
      if (images.recIconCog && images.recIconCog.width > 0) {
        drawImageContain(ctx, images.recIconCog, recIconLeft, recIconTop, recIconS, recIconS)
      }
      ctx.font = `500 ${rs(28, W)}px sans-serif`
      ctx.fillStyle = C.text
      ctx.textBaseline = 'middle'
      ctx.fillText(
        data.labels.cognitionTitle,
        recIconLeft + recIconS + rs(16, W),
        recIconTop + recIconS / 2
      )
      ctx.textBaseline = 'top'
      ctx.font = `${rs(28, W)}px sans-serif`
      ctx.fillStyle = C.sub
      let by = ly + recCardPadY + recHeadRowH + recHeadMarginBottom
      for (const ln of cogLines) {
        ctx.fillText(ln, ix + rs(32, W), by)
        by += lineH
      }

      ly += card1H + cardGap
      roundRectPath(ctx, ix, ly, iw, card2H, rs(16, W))
      ctx.fillStyle = C.innerBg
      ctx.fill()
      const recIconTop2 = ly + recCardPadY
      if (images.recIconBeh && images.recIconBeh.width > 0) {
        drawImageContain(ctx, images.recIconBeh, recIconLeft, recIconTop2, recIconS, recIconS)
      }
      ctx.font = `500 ${rs(28, W)}px sans-serif`
      ctx.fillStyle = C.text
      ctx.textBaseline = 'middle'
      ctx.fillText(
        data.labels.behaviorTitle,
        recIconLeft + recIconS + rs(16, W),
        recIconTop2 + recIconS / 2
      )
      ctx.textBaseline = 'top'
      ctx.font = `${rs(28, W)}px sans-serif`
      ctx.fillStyle = C.sub
      by = ly + recCardPadY + recHeadRowH + recHeadMarginBottom
      for (const ln of behLines) {
        ctx.fillText(ln, ix + rs(32, W), by)
        by += lineH
      }
    })
  }

  return y + side
}

export function exportReportToTempFilePath(page: PageLike, data: ReportCanvasPageData): Promise<string> {
  return new Promise((resolve, reject) => {
    const sys = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const W = sys.windowWidth || 375
    const dpr = sys.pixelRatio || 2

    const query = wx.createSelectorQuery().in(page)
    query
      .select('#reportExportCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        const node = res[0]?.node as WechatMiniprogram.Canvas | undefined
        if (!node) {
          reject(new Error('canvas node missing'))
          return
        }

        const physWUncapped = Math.floor(W * dpr)
        const layoutW =
          physWUncapped > CANVAS_MAX_EDGE_PX ? Math.max(200, Math.floor(CANVAS_MAX_EDGE_PX / dpr) - 2) : W
        const physWCap = Math.min(physWUncapped, CANVAS_MAX_EDGE_PX)

        // ① 窄条高度即可：仅需 measureText / wrapLines
        node.width = physWCap
        node.height = Math.min(512, CANVAS_MAX_EDGE_PX)
        let ctx = node.getContext('2d') as CanvasRenderingContext2D | null
        if (!ctx) {
          reject(new Error('canvas 2d context missing'))
          return
        }
        ctx.scale(dpr, dpr)

        const bottomY = measureReportBottomY(ctx, data, layoutW)
        const logicalH = Math.max(400, Math.ceil(bottomY) + 32)

        let physW = Math.floor(layoutW * dpr)
        let physH = Math.floor(logicalH * dpr)
        let u = 1
        if (physW > CANVAS_MAX_EDGE_PX || physH > CANVAS_MAX_EDGE_PX) {
          u = Math.min(CANVAS_MAX_EDGE_PX / physW, CANVAS_MAX_EDGE_PX / physH, 1)
        }
        physW = Math.max(1, Math.floor(physW * u))
        physH = Math.max(1, Math.floor(physH * u))

        // ② 按实际像素建画布，整体 uniform scale，避免超高画布 + 裁顶导致压扁、糊字
        node.width = physW
        node.height = physH
        ctx = node.getContext('2d') as CanvasRenderingContext2D | null
        if (!ctx) {
          reject(new Error('canvas 2d context missing'))
          return
        }
        ctx.scale(dpr * u, dpr * u)

        loadReportExportImages(node, data.displayAvatarUrl || DEFAULT_EXPORT_AVATAR).then((imgs) => {
          drawReportContent(ctx, data, layoutW, logicalH, imgs)
          wx.canvasToTempFilePath(
            {
              canvas: node,
              x: 0,
              y: 0,
              width: physW,
              height: physH,
              destWidth: physW,
              destHeight: physH,
              fileType: 'png',
              quality: 1,
              success: (r) => resolve(r.tempFilePath),
              fail: (e) => reject(e),
            },
            page
          )
        })
      })
  })
}
