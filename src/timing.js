// Nonblocking WebGL2 timer queries used only with ?test. Discard disjoint samples.
export function timer(renderer) {
  const gl = renderer.getContext(),
    ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const queue = [],
    gpu = []
  function begin(i) {
    if (!ext) return
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      for (const item of queue) gl.deleteQuery(item.q)
      queue.length = 0
    }
    while (queue.length && gl.getQueryParameter(queue[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q, i } = queue.shift()
      gpu[i] = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
      gl.deleteQuery(q)
    }
    if (queue.length >= 12) return
    const q = gl.createQuery()
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
    queue.push({ q, i })
    return true
  }
  return { gpu, begin, end: () => gl.endQuery(ext.TIME_ELAPSED_EXT) }
}
