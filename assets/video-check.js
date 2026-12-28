// Read only MOV / MP4 box headers and track identifiers. Never load the
// complete file, search through frames for text, play a video or send it.
(() => {
  const panel = document.querySelector('[data-video-check]');
  if (!panel || !window.Blob || !Blob.prototype.arrayBuffer) return;
  const input = panel.querySelector('input');
  const title = panel.querySelector('strong');
  const help = panel.querySelector('[data-advice]');
  const next = panel.querySelector('a');
  const four = (data, offset) => String.fromCharCode(
    ...new Uint8Array(data.buffer, offset, 4)
  );
  let selection = 0;

  async function inspect(file, request) {
    // Fixed nesting depth and a bounded number of small reads, even for a
    // damaged index. A large mdat (video data) is skipped in one step.
    let budget = 512;
    async function read(start, bytes, end) {
      if (request !== selection || --budget < 0 || start + bytes > end) throw Error();
      const data = await file.slice(start, start + bytes).arrayBuffer();
      if (data.byteLength !== bytes) throw Error();
      return new DataView(data);
    }
    async function boxes({start, end}) {
      const parts = [];
      while (start < end) {
        const header = await read(start, 8, end);
        const type = four(header, 4);
        let size = header.getUint32(0);
        let body = start + 8;
        if (size === 1) {
          const large = await read(body, 8, end);
          size = large.getUint32(0) * 4294967296 + large.getUint32(4);
          body += 8;
        } else if (size === 0) {
          size = end - start;
        }
        if (!Number.isSafeInteger(size) || size > end - start || start + size < body) throw Error();
        parts.push({type, start: body, end: start + size});
        start += size;
      }
      return parts;
    }
    function one(parts, type) {
      const found = parts.filter(part => part.type === type);
      if (found.length !== 1) throw Error();
      return found[0];
    }

    const top = await boxes({start: 0, end: file.size});
    if (!top.some(box => box.type === 'mdat' && box.end > box.start)) throw Error();
    const ftyp = one(top, 'ftyp');
    const brand = four(await read(ftyp.start, 8, ftyp.end), 0);
    const container = brand === 'qt  ' ? 'MOV' :
      /^(mp4[12]|isom|iso[2-6]|M4V )$/.test(brand) ? 'MP4' : null;
    if (!container) throw Error();

    const movie = await boxes(one(top, 'moov'));
    const codecs = new Set();
    for (const track of movie.filter(part => part.type === 'trak')) {
      const media = await boxes(one(await boxes(track), 'mdia'));
      const handler = one(media, 'hdlr');
      if (four(await read(handler.start, 12, handler.end), 8) !== 'vide') continue;
      const info = await boxes(one(media, 'minf'));
      const table = await boxes(one(info, 'stbl'));
      const descriptions = one(table, 'stsd');
      const count = (await read(descriptions.start, 8, descriptions.end)).getUint32(4);
      const entries = await boxes({start: descriptions.start + 8, end: descriptions.end});
      if (!count || count !== entries.length) throw Error();
      for (const entry of entries) {
        if (entry.end - entry.start < 78) throw Error();
        if (['avc1', 'avc3'].includes(entry.type)) codecs.add('H.264');
        else if (['hvc1', 'hev1'].includes(entry.type)) codecs.add('HEVC (H.265)');
        else throw Error();
      }
    }
    if (codecs.size !== 1) throw Error();
    return {container, codec: [...codecs][0]};
  }

  function show(heading, text, slug, label) {
    title.parentElement.hidden = false;
    title.textContent = heading;
    help.textContent = text;
    next.hidden = !slug;
    next.textContent = label || '';
    if (slug) next.href = slug === panel.dataset.videoCheck ? '#download' : '../' + slug + '/';
    else next.removeAttribute('href');
  }

  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    const request = ++selection;
    input.value = '';
    show('Reading video details…', '');
    try {
      const {container, codec} = await inspect(file, request);
      if (request !== selection) return;
      const heading = container + ' · ' + codec;
      if (codec === 'HEVC (H.265)') {
        show(heading, 'If your player or upload needs H.264, use Hevcly. Changing the file extension alone keeps the HEVC video.',
          'hevc-to-mp4', 'Try Hevcly free');
      } else if (container === 'MOV') {
        show(heading, 'Your video already uses H.264. If the site requires an MP4 file, MOV to MP4 can make a copy.',
          'mov-to-mp4', 'See MOV to MP4 pricing');
      } else {
        show(heading, 'This file already has H.264 video in an MP4. If that’s all you need, skip conversion. Check the upload size and audio requirements next.');
      }
    } catch {
      if (request === selection) show('Format unconfirmed', 'Try the original MOV or MP4 from Files. This check recognizes common H.264 and HEVC headers. It cannot verify playback or every type of video.');
    }
  });
  panel.hidden = false;
})();
