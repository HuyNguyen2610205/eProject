// Sample only solid glyph interiors, using two temporary text fills to exclude antialiasing.
module.exports = async function measureHero(page) {
  const results = {}
  for (const [name,selector,threshold] of [['title','#home h1',3],['subtitle','#home h1 + p',4.5]]) {
    const node = page.locator(selector)
    const images = []
    for (const fill of ['','transparent','black','white']) {
      const style = fill ? selector + ', ' + selector + ' * { -webkit-text-fill-color: '+fill+' !important }' : ''
      const image = await node.screenshot({ animations:'disabled', style })
      images.push(image.toString('base64'))
    }
    results[name] = await page.evaluate(async ({ images, threshold }) => {
      const [actual, background, black, white] = await Promise.all(images.map(async data => {
        const img = new Image()
        img.src = 'data:image/png;base64,'+data
        await img.decode()
        const ctx = new OffscreenCanvas(img.width,img.height).getContext('2d')
        ctx.drawImage(img,0,0)
        return ctx.getImageData(0,0,img.width,img.height).data
      }))
      const linear = value => value <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4
      const lum = (a,i) => .2126*linear(a[i]/255)+.7152*linear(a[i+1]/255)+.0722*linear(a[i+2]/255)
      let min = 21, samples = 0, below = 0
      for (let i=0;i<actual.length;i+=4) {
        if (white[i]-black[i] < 254) continue
        const a = lum(actual,i), b = lum(background,i)
        const ratio = (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
        min = Math.min(min,ratio)
        samples++
        if (ratio < threshold) below++
      }
      if (!samples) throw Error('No solid glyph samples')
      return {threshold, min:+min.toFixed(2), samples, below, belowPct:+(100*below/samples).toFixed(1)}
    }, { images,threshold })
  }
  return results
}
