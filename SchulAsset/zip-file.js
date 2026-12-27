// Puts files into one ZIP file, in the browser and without a library.
// The files are only packed, not compressed: PDF files are compressed already.
//
// files = [{ name: 'a.pdf', data: Uint8Array }, …]. Returns a Blob.

const _CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

// The checksum that ZIP asks for.
function _crc32(data) {
  let crc = 0xFFFFFFFF;
  for (const byte of data) crc = _CRC_TABLE[(crc ^ byte) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

// Numbers as ZIP wants them: [value, bytes], lowest byte first.
function _zipNumbers(...fields) {
  const bytes = [];
  for (const [value, size] of fields) {
    for (let i = 0; i < size; i++) bytes.push(Math.floor(value / 256 ** i) & 0xFF);
  }
  return new Uint8Array(bytes);
}

function makeZip(files, now = new Date()) {
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1;
  const date = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
  const parts = [], directory = [];
  let offset = 0, directorySize = 0;

  for (const { name, data } of files) {
    const fileName = new TextEncoder().encode(name);
    // The same in front of the file and in the directory: version, names in UTF-8, not compressed, …
    const about = [[20, 2], [0x0800, 2], [0, 2], [time, 2], [date, 2], [_crc32(data), 4],
                   [data.length, 4], [data.length, 4], [fileName.length, 2], [0, 2]];
    const header = _zipNumbers([0x04034B50, 4], ...about);
    const entry  = _zipNumbers([0x02014B50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]);
    parts.push(header, fileName, data);
    directory.push(entry, fileName);
    offset        += header.length + fileName.length + data.length;
    directorySize += entry.length + fileName.length;
  }
  const end = _zipNumbers([0x06054B50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2],
                          [directorySize, 4], [offset, 4], [0, 2]);
  return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}
