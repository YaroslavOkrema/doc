import koffi from 'koffi'

const kernel = koffi.load('kernel32.dll')
const enumerate = kernel.func('int __stdcall K32EnumProcesses(void *ids, uint32_t bytes, _Out_ uint32_t *used)')
const open = kernel.func('void * __stdcall OpenProcess(uint32_t access, int inherit, uint32_t pid)')
const query = kernel.func('int __stdcall QueryFullProcessImageNameW(void *handle, uint32_t flags, void *path, _Inout_ uint32_t *size)')
const close = kernel.func('int __stdcall CloseHandle(void *handle)')
const user = koffi.load('user32.dll')
const findWindow = user.func('void * __stdcall FindWindowW(str16 className, str16 title)')
const limitedQuery = 0x1000

export function runningPaths() {
  let ids = new Uint32Array(1024)
  const used = [0]
  while (true) {
    if (!enumerate(ids, ids.byteLength, used)) throw new Error('Cannot enumerate processes')
    if (used[0] < ids.byteLength) break
    ids = new Uint32Array(ids.length * 2)
  }

  const paths = new Set<string>()
  const buffer = Buffer.alloc(32768 * 2)
  const explorerOpen = findWindow('CabinetWClass', null) || findWindow('ExploreWClass', null)
  for (const pid of ids.subarray(0, used[0] / ids.BYTES_PER_ELEMENT)) {
    const handle = open(limitedQuery, 0, pid)
    if (!handle) continue
    try {
      const size = [buffer.length / 2]
      if (!query(handle, 0, buffer, size)) continue
      const path = buffer.toString('utf16le', 0, size[0] * 2).toLowerCase()
      if (explorerOpen || !path.endsWith('\\explorer.exe')) paths.add(path)
    } finally {
      close(handle)
    }
  }
  return paths
}
