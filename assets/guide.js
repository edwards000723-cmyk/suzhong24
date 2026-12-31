'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s),
    all = (s, r = document) => Array.from(r.querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');
  const key = 'sz24.preview.';
  let writable = false;
  try {
    localStorage.setItem(key + 'check', '1');
    localStorage.removeItem(key + 'check');
    writable = true;
  } catch {}
  function value(n, next) {
    try {
      if (next === null) localStorage.removeItem(key + n);
      else if (next !== undefined) localStorage.setItem(key + n, JSON.stringify(next));
      return JSON.parse(localStorage.getItem(key + n));
    } catch {
      return null;
    }
  }
  function saved() {
    const v = value('saved');
    return Array.isArray(v) ? [...new Set(v.filter(id=>typeof id==='string'&&/^(0[1-9]|1\d|2[0-4])$/.test(id)))] : [];
  }
  const forget = $('[data-forget]');
  if (forget && writable) {
    forget.hidden = false;
    forget.onclick = () => {
      for (const k of ['saved', 'mode', 'speed', 'readersize', ...Array.from({ length: 24 }, (_, i) => 'at' + pad(i + 1))])
        value(k, null);
      forget.nextElementSibling.textContent = ' 已清除';
    };
  }
  const id = $('[data-scene]')?.dataset.scene;
  const save = $('[data-save]');
  if (save && writable) {
    save.hidden = false;
    const reflect = () => {
      const on = saved().includes(id);
      save.setAttribute('aria-pressed', String(on));
      $('span', save).textContent = on ? '已收藏' : '收藏';
    };
    reflect();
    for (const event of ['pageshow', 'focus', 'storage']) window.addEventListener(event, reflect);
    document.addEventListener('visibilitychange', reflect);
    save.onclick = () => {
      const ids = saved();
      value('saved', ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]);
      reflect();
      if(saved().includes(id)===ids.includes(id))$('span',save).textContent='保存失败';
    };
  }
  const cat = $('.catalogue');
  if (cat) {
    const q = $('#q'),
      only = $('[data-only]'),
      mode = $('[data-mode]'),
      rows = all('[data-id]'),
      empty = $('#empty');
    $('.search').hidden = false;
    $('.toggles').hidden = false;
    only.hidden = !writable;
    const filter = () => {
      const text = q.value.toLowerCase().trim(),
        n = /^\d{1,2}$/.test(text) ? pad(+text) : '',
        stars = saved(),
        flag = only.getAttribute('aria-pressed') === 'true';
      let count = 0;
      for (const row of rows) {
        const isSaved = stars.includes(row.dataset.id);
        row.classList.toggle('saved', isSaved);
        row.hidden =
          (flag && !isSaved) || (n ? row.dataset.id !== n : !row.dataset.name.toLowerCase().includes(text));
        if (!row.hidden) count++;
      }
      cat.classList.toggle('filtered', flag || !!text);
      $('.jump').hidden = flag || !!text;
      empty.hidden = count > 0;
      empty.textContent =
        flag && !stars.length
          ? '还没有收藏。进入任一景点，点标题旁的收藏即可。'
          : '未找到景点，请更换关键词或取消筛选。';
      $('[data-count]').textContent = '共 ' + count + ' 景';
    };
    function setMode(compact) {
      cat.classList.toggle('compact', compact);
      mode.setAttribute('aria-pressed', String(compact));
      $('span', mode).textContent = compact ? '图目' : '简目';
    }
    setMode(value('mode') === true);
    mode.onclick = () => {
      const v = !cat.classList.contains('compact');
      setMode(v);
      value('mode', v);
    };
    only.onclick = () => {
      only.setAttribute('aria-pressed', String(only.getAttribute('aria-pressed') !== 'true'));
      filter();
    };
    q.oninput = filter;
    $('[data-clear]').onclick = () => {
      q.value = '';
      only.setAttribute('aria-pressed', 'false');
      filter();
      q.focus();
    };
    window.addEventListener('pageshow', filter);
    window.addEventListener('storage', filter);
    filter();
  }
  function gesture(el, onSwipe) {
    let start;
    el.addEventListener(
      'touchstart',
      (e) => {
        start =
          e.touches.length === 1 && !e.target.closest('.strip, .turn, .byline, button') ? e.touches[0] : null;
      },
      { passive: true },
    );
    el.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length > 1) start = null;
      },
      { passive: true },
    );
    el.addEventListener(
      'touchend',
      (e) => {
        const t = e.changedTouches[0];
        if (
          start &&
          Math.abs(t.clientX - start.clientX) > 56 &&
          Math.abs(t.clientY - start.clientY) < 40 &&
          !(window.visualViewport?.scale > 1.1)
        )
          onSwipe(t.clientX < start.clientX ? 1 : -1);
        start = null;
      },
      { passive: true },
    );
  }
  for (const box of all('[data-cycle]')) {
    const panels = all('[data-panel]', box),
      thumbs = all('[data-pick]', box),
      bar = $('.turn', box),
      demo = $('[data-demo]', box);
    if (!panels.length) continue;
    let pos = 0,
      dialog,
      zoom = 1,
      track;
    if (demo) {
      track = new Audio();
      track.preload = 'none';
      let delay;
      const say = (t) => {
        clearTimeout(delay);
        $('.demo-info', box).textContent = t;
      };
      function repaint() {
        const play = !track.paused && !track.ended && !track.error;
        demo.classList.toggle('on', play);
        $('span', demo).textContent = play ? '暂停' : '听此景';
        demo.setAttribute(
          'aria-label',
          (play ? '暂停' : '试听') + panels[pos].querySelector('figcaption').textContent.trim(),
        );
        $('small', demo).textContent = track.currentTime
          ? Math.floor(track.currentTime / 60) + ':' + pad(Math.floor(track.currentTime % 60))
          : panels[pos].dataset.time;
      }
      track.onplaying = () => {
        say('');
        repaint();
      };
      track.onpause = track.ontimeupdate = track.onended = repaint;
      const hint=t=>{ $('.demo-info',box).textContent=t; repaint() };
      track.onwaiting = () => {if (!track.paused) hint('正在加载…')};
      track.onstalled = () => {if (!track.paused && track.readyState < 3) hint('正在缓冲…')};
      window.addEventListener('offline',()=>{if(!track.paused && track.readyState<3)hint('网络已断开，请稍后重试')});
      track.onerror = () => {
        if (track.getAttribute('src')) {
          track.pause();
          repaint();
          say('暂时无法播放，请重试。');
        }
      };
      demo.onclick = () => {
        if (!track.paused && !track.error) {
          say('');
          return track.pause();
        }
        if (!track.getAttribute('src') || track.error) track.src = panels[pos].dataset.listen;
        say('正在加载…');
        delay = setTimeout(() => {
          if (!track.paused) {
            demo.reset();
            say('载入较慢，请点听此景重试。');
          }
        }, 9000);
        track.play()?.catch((e) => {
          if (e.name !== 'AbortError') say('播放未成功，请重试。');
        });
      };
      window.addEventListener('pagehide', () => track.pause());
      demo.reset = () => {
        if (track.getAttribute('src')) {
          track.pause();
          track.removeAttribute('src');
          track.load();
        }
        say('');
        demo.hidden = !panels[pos].dataset.listen;
        repaint();
      };
    }
    if (bar && panels.length > 1) bar.hidden = false;
    if (thumbs.length) $('.strip', box).hidden = false;
    function show(n) {
      pos = (n + panels.length) % panels.length;
      panels.forEach((f, i) => {
        f.hidden = i !== pos;
        // Load each gallery plate on first selection. Until then reuse the thumbnail.
        if (i === pos) {
          const photo = document.documentElement.hasAttribute('data-stored') ? null : $('img[data-detail]', f);
          if (photo) {
            photo.hidden = false;
            photo.src = photo.dataset.detail;
            delete photo.dataset.detail;
          }
        }
      });
      thumbs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === pos)));
      if (thumbs[pos]) {
        const rail = thumbs[pos].parentElement,
          target = thumbs[pos].getBoundingClientRect(),
          box = rail.getBoundingClientRect();
        if (target.left < box.left + 4) rail.scrollLeft += target.left - box.left - 4;
        if (target.right > box.right - 4) rail.scrollLeft += target.right - box.right + 4;
      }
      if (bar) $('[data-step]', bar).textContent = pad(pos + 1) + ' / ' + pad(panels.length);
      if (demo) demo.reset();
      if (dialog?.open) paint();
    }
    function move(step) {
      show(pos + step);
    }
    for (const b of thumbs) b.onclick = () => show(+b.dataset.pick);
    for (const b of all('[data-move]', box)) b.onclick = () => move(+b.dataset.move);
    function arrows(e) {
      if (!['ArrowRight', 'ArrowLeft'].includes(e.key) || zoom > 1) return;
      e.preventDefault();
      move(e.key === 'ArrowRight' ? 1 : -1);
      if (e.target.matches('[data-pick]')) thumbs[pos].focus();
      if (e.target.matches('.zoom')) $('.zoom', panels[pos]).focus();
    }
    box.addEventListener('keydown', arrows);
    gesture(box, move);
    show(0);
    box.dataset.ready = 'true';
    for (const f of panels) {
      const im = $('img', f);
      function failed() {
        if (im.closest('picture')?.querySelector('source')) {
          im.closest('picture').querySelector('source').remove();
          im.hidden = false;
          return;
        }
        if(im.dataset.full)return;
        if (im.srcset) {
          im.removeAttribute('srcset');
          return;
        }
        if (!im.dataset.retried) {
          const b = thumbs[panels.indexOf(f)];
          if (b) {
            im.dataset.retried = '1';
            im.hidden = false;
            im.src = $('img', b).src;
            return;
          }
        }
        im.hidden = true;
        f.classList.add('lost');
      }
      im.addEventListener('error', failed);
      im.addEventListener('load', () => {
        im.hidden = false;
        f.classList.remove('lost');
      });
      if (im.complete && !im.naturalWidth) failed();
    }
    if (
      !box.classList.contains('atlas') ||
      !window.HTMLDialogElement ||
      !HTMLDialogElement.prototype.showModal
    )
      continue;
    dialog = document.createElement('dialog');
    dialog.className = 'viewer';
    dialog.setAttribute('aria-label', '高清图像');
    dialog.innerHTML =
      '<header><button autofocus data-exit>关闭 ×</button><button data-mag aria-pressed="false">放大</button><a target="_blank" rel="noopener" data-file>查看原尺寸 ↗</a></header><div class="canvas" tabindex="0" role="region" aria-label="图像，可放大后滚动查看"><img alt=""></div><div class="caption"><button aria-label="前一张">←</button><p aria-live="polite"></p><button aria-label="后一张">→</button></div>';
    document.body.append(dialog);
    const canvas = $('.canvas', dialog),
      big = $('img', canvas),
      mag = $('[data-mag]', dialog),
      [prev, next] = all('.caption button', dialog);
    let drag;
    big.draggable = false;
    canvas.addEventListener('pointerdown', (e) => {
      if (zoom === 1 || e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = [e.clientX + canvas.scrollLeft, e.clientY + canvas.scrollTop];
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (drag) {
        canvas.scrollLeft = drag[0] - e.clientX;
        canvas.scrollTop = drag[1] - e.clientY;
      }
    });
    canvas.addEventListener('lostpointercapture', () => (drag = null));
    function magnify(x) {
      zoom = x;
      const on = x > 1;
      mag.textContent = on ? '还原' : '放大';
      mag.setAttribute('aria-pressed', String(on));
      big.style.width = on
        ? Math.max(canvas.clientWidth * 1.6, Math.min(big.naturalWidth, canvas.clientWidth * 3)) + 'px'
        : '';
      canvas.classList.toggle('enlarged', on);
      canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
      canvas.scrollTop = (canvas.scrollHeight - canvas.clientHeight) / 2;
    }
    function paint() {
      const pic = panels[pos],
        link = $('.zoom', pic);
      mag.disabled = false;
      magnify(1);
      big.alt = $('img', pic).alt;
      big.hidden = false;
      big.src = link.href;
      $('[data-file]', dialog).href = link.href;
      $('.caption p', dialog).textContent = pos + 1 + ' / ' + panels.length + '　' + big.alt;
    }
    big.onerror = () => {
      mag.disabled = true;
      big.hidden = true;
      $('.caption p', dialog).textContent = '大图加载失败，关闭后可再试。';
    };
    mag.onclick = big.ondblclick = () => magnify(zoom === 1 ? 2 : 1);
    prev.onclick = () => move(-1);
    next.onclick = () => move(1);
    prev.hidden = next.hidden = panels.length < 2;
    $('[data-exit]', dialog).onclick = () => dialog.close();
    dialog.onkeydown = arrows;
    dialog.onclose = () => {
      magnify(1);
      document.body.style.overflow = '';
      $('.zoom', panels[pos]).focus({ preventScroll: true });
    };
    gesture(canvas, (n) => {
      if (zoom === 1) move(n);
    });
    for (const link of all('.zoom', box))
      link.onclick = (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        dialog.showModal();
        paint();
        document.body.style.overflow = 'hidden';
      };
  }
  const reading = $('.texts .reading');
  if (reading) {
    const pair = document.createElement('details');
    pair.className = 'parallel';
    pair.innerHTML = '<summary>对读另一份文稿</summary><div></div>';
    const target = $('div', pair);
    const options = $('.read-options', reading);
    options.after(pair);
    function change() {
      const first = $('[data-tab][aria-selected=true]')?.dataset.tab;
      if (!first) return;
      const second = first === 'intro' ? 'local' : 'intro';
      const src = document.getElementById(second);
      const active = document.getElementById(first);
      if (!src || !active) return;
      active.after(pair);
      $('summary', pair).textContent = second === 'intro' ? '中文对读' : '苏州话对读';
      target.replaceChildren(...Array.from(src.children, (n) => n.cloneNode(true)));
    }
    document.addEventListener('DOMContentLoaded', change);
    new MutationObserver(change).observe(options, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-selected'],
    });
  }
  const audio = $('[data-audio]');
  if (audio && id) {
    const rate = $('[data-rate]'),
      ctrl = $('[data-custom]'),
      seek = $('[data-seek]');
    const tools = document.createElement('div');
    tools.className = 'practice';
    tools.innerHTML =
      '<button data-echo>↶  回听 5 秒</button><button aria-pressed="false" data-loop>单景循环</button><button hidden data-resume></button>';
    ctrl.append(tools);
    const loop = $('[data-loop]'),
      echo = $('[data-echo]'),
      resume = $('[data-resume]');
    loop.onclick = () => {
      audio.loop = !audio.loop;
      loop.setAttribute('aria-pressed', String(audio.loop));
      loop.textContent = audio.loop ? '循环中' : '单景循环';
    };
    echo.disabled = true;
    audio.addEventListener('loadedmetadata', () => (echo.disabled = false));
    echo.onclick = () => {
      audio.currentTime = Math.max(0, audio.currentTime - 5);
      audio.play()?.catch(() => {});
    };
    if ('IntersectionObserver' in window) {
      const dock = document.createElement('aside');
      dock.hidden = true;
      dock.className = 'mini';
      dock.setAttribute('aria-label', '随读播放控制');
      dock.innerHTML =
        '<span></span><button data-rewind>回听 5 秒</button><button data-pause>暂停</button><button data-hide aria-label="收起随读控制">×</button>';
      document.body.append(dock);
      let away = false,
        dismissed = false,
        started = false;
      function update() {
        dock.hidden = !away || dismissed || !started || audio.ended || !!audio.error;
        $('[data-pause]', dock).textContent = audio.paused ? '继续' : '暂停';
        $('span', dock).textContent =
          '第 ' +
          id +
          ' 景　' +
          Math.floor(audio.currentTime / 60) +
          ':' +
          pad(Math.floor(audio.currentTime % 60));
      }
      new IntersectionObserver(([entry]) => {
        away = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        if (!away) dismissed = false;
        update();
      }).observe(ctrl);
      audio.addEventListener('playing', () => {
        started = true;
        update();
      });
      for (const name of ['timeupdate', 'pause', 'error', 'ended']) audio.addEventListener(name, update);
      $('[data-pause]', dock).onclick = () => $('[data-play]').click();
      $('[data-rewind]', dock).onclick = () => echo.click();
      $('[data-hide]', dock).onclick = () => {
        dismissed = true;
        update();
      };
    }
    const stored = value('at' + id);
    if (
      stored?.version === audio.dataset.version &&
      stored?.src === audio.getAttribute('src') &&
      Number.isFinite(stored.time) && stored.time >= 3 && stored.time < +audio.dataset.seconds
    ) {
      resume.hidden = false;
      resume.textContent = '接着听 ' + Math.floor(stored.time / 60) + ':' + pad(Math.floor(stored.time % 60));
      resume.onclick = () => {
        const to = () => {
          if (stored.time < audio.duration - 1) audio.currentTime = stored.time;
        };
        if (audio.readyState >= 1) to();
        else audio.addEventListener('loadedmetadata', to, { once: true });
        $('[data-play]').click();
      };
    }
    function keep() {
      if (!audio.duration) return;
      const t = Math.floor(audio.currentTime);
      value(
        'at' + id,
        t < 3 || audio.ended || audio.duration - t < 2
          ? null
          : { time: t, src: audio.getAttribute('src'), version: audio.dataset.version },
      );
    }
    audio.addEventListener('playing', () => (resume.hidden = true));
    audio.addEventListener('pause', keep);
    audio.addEventListener('ended', keep);
    window.addEventListener('pagehide', () => {
      keep();
      audio.pause();
    });
    rate.addEventListener('change', () => value('speed', +rate.value));
    const speed = value('speed');
    if ([0.75, 1, 1.25, 1.5, 2].includes(speed)) {
      try {
        rate.value = String(speed);
        audio.defaultPlaybackRate = audio.playbackRate = speed;
      } catch {}
    }
  }
})();
(() => {
  const root = document.querySelector('.radio');
  if (!root) return;
  const q = (s) => root.querySelector(s),
    all = (s) => [...root.querySelectorAll(s)];
  const audio = q('audio'),
    pick = all('[data-tune]'),
    cards = all('[data-sheet]'),
    lines = all('[data-lines]');
  if (!audio || !pick.length || !audio.play) return;
  const play = q('[data-run]'),
    back = q('[data-back]'),
    ahead = q('[data-ahead]'),
    pace = q('[data-pace]'),
    msg = q('[data-info]');
  let index = 0,
    waiting,
    request = 0,
    done = false;
  const status = (s) => {
    clearTimeout(waiting);
    msg.textContent = s;
  };
  let interrupted = 0;
  audio.addEventListener('loadedmetadata', () => {
    if (interrupted > 0 && interrupted < audio.duration - 0.3) audio.currentTime = interrupted;
    interrupted = 0;
  });
  const slow = () => {
    status('正在载入第 ' + pick[index].dataset.no + ' 景…');
    waiting = setTimeout(() => {
      if (!audio.paused) {
        audio.pause();
        interrupted = audio.currentTime || interrupted;
        audio.removeAttribute('src');
        audio.hidden = true;
        audio.load();
        status('载入较慢，请点重试或换一段。');
        play.textContent = '重试';
      }
    }, 10000);
  };
  function mark() {
    pick.forEach((b, j) => {
      if (j === index) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
      cards[j].hidden = lines[j].hidden = j !== index;
    });
    back.disabled = index === 0;
    ahead.disabled = index === pick.length - 1;
    audio.setAttribute('aria-label', '第 ' + pick[index].dataset.no + ' 景录音');
  }
  function speed() {
    try {
      audio.defaultPlaybackRate = audio.playbackRate = Number(pace.value);
    } catch {
      pace.parentElement.hidden = true;
    }
  }
  function start(i) {
    if (i < 0 || i >= pick.length) return;
    const token = ++request;
    if (i !== index || done || audio.error || !audio.getAttribute('src')) {
      if (i !== index || done) interrupted = 0;
      else interrupted = audio.currentTime || interrupted;
      audio.src = pick[i].dataset.tune;
      index = i;
      mark();
      speed();
    }
    audio.hidden = false;
    done = false;
    slow();
    play.textContent = '暂停';
    audio.play()?.catch((e) => {
      if (token !== request || e.name === 'AbortError') return;
      if (!audio.error) {
        play.textContent = '继续播放';
        status('请点继续播放，或使用下方的播放器。');
      }
    });
  }
  function pause() {
    audio.pause();
    status('');
    play.textContent = '继续播放';
  }
  audio.onwaiting = () => {
    if (!audio.paused) slow();
  };
  audio.onplaying = () => {
    done = false;
    status('正在播放第 ' + pick[index].dataset.no + ' 景');
    play.textContent = '暂停';
  };
  audio.onpause = () => {
    if (audio.paused && !audio.ended && !audio.error && audio.getAttribute('src')) {
      status('');
      play.textContent = '继续播放';
    }
  };
  audio.onerror = () => {
    if (!audio.getAttribute('src')) return;
    audio.pause();
    interrupted = audio.currentTime || interrupted;
    status('录音加载失败，请重试或换一段。');
    play.textContent = '重试';
  };
  audio.onended = () => {
    if (index < pick.length - 1) start(index + 1);
    else {
      done = true;
      status('本次连听结束。');
      play.textContent = '从头再听';
    }
  };
  play.onclick = () => (audio.paused || audio.error || done ? start(done ? 0 : index) : pause());
  back.onclick = () => start(index - 1);
  ahead.onclick = () => start(index + 1);
  pace.onchange = speed;
  pick.forEach((button, j) => {
    button.hidden = false;
    button.onclick = () => {
      start(j);
      if (matchMedia('(max-width: 860px)').matches) q('.deck').scrollIntoView({ block: 'start' });
    };
  });
  all('.fallback').forEach((x) => (x.hidden = true));
  q('.console').hidden = false;
  mark();
  window.addEventListener('pagehide', () => {
    audio.pause();
    clearTimeout(waiting);
  });
})();

;'use strict';
(() => {
  const $ = (key, root = document) => root.querySelector(key);
  const all = (key, root = document) => Array.from(root.querySelectorAll(key));
  function missing(img) {
    if (img.closest('.atlas .zoom, .plates, .opening .window')) return;
    if (img._preview) {
      img.removeAttribute('srcset');
      img.src=img._preview;
      img._preview=null;
      img.dataset.recover='1';
      return;
    }
    const fig = img.closest('figure');
    img.hidden = true;
    if (fig && !img.closest('.atlas, .overture, .catalogue, .paths, .compare, .memory')) {
      fig.classList.add('failed');
      const label = $('figcaption', fig);
      if (label) label.textContent = '图片暂时无法显示 · ' + img.alt;
    }
  }
  for (const img of all('img')) {
    img.addEventListener('error', () => missing(img));
    if (img.complete && !img.naturalWidth) missing(img);
  }
  const search = $('.search');
  if (search && !document.querySelector('.catalogue')) {
    const input = $('#q'),
      rows = all('[data-id]');
    search.hidden = false;
    function filter() {
      const q = input.value.trim().toLowerCase();
      const id = /^\d{1,2}$/.test(q) ? ('0' + q).slice(-2) : '';
      let shown = 0;
      for (const row of rows) {
        row.hidden = id ? row.dataset.id !== id : !row.dataset.name.toLowerCase().includes(q);
        if (!row.hidden) shown++;
      }
      $('[data-count]').textContent = shown + ' 个结果';
      $('#empty').hidden = shown > 0;
      $('.jump').hidden = !!q;
    }
    input.addEventListener('input', filter);
    $('[data-clear]').addEventListener('click', () => {
      input.value = '';
      filter();
      input.focus();
    });
    window.addEventListener('pageshow', filter);
    filter();
  }
  const reading = $('.reading');
  if (reading) {
    const button = $('[data-size]');
    $('[data-size-controls]').hidden = false;
    function resize(large) {
      reading.dataset.font = large ? 'large' : 'normal';
      button.setAttribute('aria-pressed', String(large));
      try {
        localStorage.setItem('sz24.preview.readersize', reading.dataset.font);
      } catch {}
    }
    try {
      resize(localStorage.getItem('sz24.preview.readersize') === 'large');
    } catch {
      resize(false);
    }
    button.addEventListener('click', () => resize(reading.dataset.font !== 'large'));
    const box = $('.tabs'),
      tabs = all('[data-tab]');
    box.setAttribute('role', 'tablist');
    box.hidden = false;
    const panel = (t) => document.getElementById(t.dataset.tab);
    function open(t) {
      for (const tab of tabs) {
        tab.tabIndex = tab === t ? 0 : -1;
        tab.setAttribute('aria-selected', String(tab === t));
        panel(tab).hidden = tab !== t;
      }
    }
    for (const t of tabs) {
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-controls', t.dataset.tab);
      panel(t).setAttribute('role', 'tabpanel');
      panel(t).setAttribute('aria-labelledby', t.id);
      t.addEventListener('click', () => open(t));
      t.addEventListener('keydown', (e) => {
        const i = tabs.indexOf(t);
        const index = {
          ArrowLeft: (i + tabs.length - 1) % tabs.length,
          ArrowRight: (i + 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1,
        }[e.key];
        if (index === undefined) return;
        e.preventDefault();
        open(tabs[index]);
        tabs[index].focus();
      });
    }
    open(
      tabs.find((t) => location.hash === '#' + t.dataset.tab) ||
        tabs.find((t) => t.dataset.tab === reading.dataset.first) ||
        tabs[0],
    );
  }
  // Don't replace the accessible native player when the stylesheet did not load.
  const a = $('[data-audio]');
  if (
    !a ||
    !a.play ||
    getComputedStyle(document.documentElement).getPropertyValue('--player-ready').trim() !== '1'
  )
    return;
  const bars = all('.bars i');
  let filled = 0;
  const play = $('[data-play]'),
    seek = $('[data-seek]'),
    time = $('[data-time]'),
    rate = $('[data-rate]'),
    status = $('[data-status]'),
    retry = $('[data-retry]');
  const initial = time.textContent;
  const stamp = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
  let requested = false,
    timer,
    attempt = 0;
  function refresh() {
    const playing = !a.paused && !a.ended;
    play.classList.toggle('running', playing);
    play.setAttribute('aria-label', playing ? '暂停苏州话男声录音' : '播放苏州话男声录音');
    const ok = Number.isFinite(a.duration) && a.duration > 0;
    seek.disabled = !ok;
    seek.value = ok ? Math.round((a.currentTime * 1000) / a.duration) : 0;
    seek.parentNode.style.setProperty('--played', seek.value / 10 + '%');
    time.textContent = ok ? stamp(a.currentTime) + ' / ' + stamp(a.duration) : initial;
    seek.setAttribute('aria-valuetext', time.textContent);
    const next = Math.floor((bars.length * Number(seek.value)) / 1000);
    while (filled < next) bars[filled++].classList.add('heard');
    while (filled > next) bars[--filled].classList.remove('heard');
  }
  function say(msg, failed = false) {
    clearTimeout(timer);
    status.textContent = msg;
    retry.hidden = !failed;
  }
  function wait(msg) {
    say(msg);
    timer = setTimeout(() => {
      if (!a.paused && a.readyState < 3) say(navigator.onLine?'加载较慢，可先读文稿':'网络中断，请联网重试', true);
    }, 4000);
  }
  function error() {
    say('暂时无法播放，请重试或先读文稿。', true);
    refresh();
  }
  function start() {
    requested = true;
    const mine = ++attempt;
    wait('正在载入录音…');
    try {
      const p = a.play();
      if (p)
        p.catch((e) => {
          if (attempt === mine && e.name !== 'AbortError') error();
        });
    } catch {
      error();
    }
  }
  play.addEventListener('click', () => {
    if (a.error) retry.click();
    else if (a.paused || a.ended) start();
    else a.pause();
  });
  // A retry can itself fail before metadata arrives. Keep the last valid time.
  let interrupted = 0;
  a.addEventListener('loadedmetadata', () => {
    if (interrupted > 0 && interrupted < a.duration - 0.3) a.currentTime = interrupted;
    interrupted = 0;
  });
  retry.addEventListener('click', () => {
    interrupted = a.currentTime || interrupted;
    a.load();
    try {
      a.defaultPlaybackRate = a.playbackRate = Number(rate.value);
    } catch {}
    start();
    play.focus();
  });
  seek.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key) && Number.isFinite(a.duration)) {
      e.preventDefault();
      a.currentTime = Math.max(0, Math.min(a.duration, a.currentTime + (e.key === 'ArrowLeft' ? -1 : 1)));
      refresh();
    }
  });
  seek.addEventListener('input', () => {
    if (Number.isFinite(a.duration)) {
      a.currentTime = (Number(seek.value) / 1000) * a.duration;
      refresh();
    }
  });
  if (!('playbackRate' in a)) rate.closest('label').hidden = true;
  rate.addEventListener('change', () => {
    try {
      a.defaultPlaybackRate = a.playbackRate = Number(rate.value);
      if (Math.abs(a.playbackRate - Number(rate.value)) > 0.01) throw Error();
    } catch {
      try {
        a.playbackRate = 1;
      } catch {}
      rate.closest('label').hidden = true;
      say('浏览器不支持倍速，按原速收听。');
    }
  });
  a.addEventListener('play', refresh);
  a.addEventListener('playing', () => {
    say('正在播放');
    refresh();
  });
  a.addEventListener('waiting', () => {
    if (requested && !a.paused) wait('正在缓冲…');
  });
  a.addEventListener('pause', () => {
    if (requested && a.paused && !a.ended && !a.error) say('已暂停');
    refresh();
  });
  a.addEventListener('ended', () => {
    say('播放结束，可重新收听。');
    refresh();
  });
  a.addEventListener('error', () => {
    if (requested) error();
  });
  for (const e of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked', 'emptied'])
    a.addEventListener(e, refresh);
  refresh();
  play.textContent = '';
  play.hidden = false;
  $('[data-custom]').hidden = false;
  a.controls = false;
  a.hidden = true;
})();

;(()=>{
  // Only warm the current clip after paint. Do not fetch a playlist.
  const a=document.querySelector('audio[data-audio],.radio audio');
  const first=document.querySelector('[data-tune]');
  if(!a||document.documentElement.hasAttribute('data-stored')||location.search.includes('lite=1')||location.protocol==='file:'||navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||''))return;
  let interacted=false;
  a.addEventListener('play',()=>interacted=true,{once:true});
  window.addEventListener('load',()=>setTimeout(()=>{
    if(interacted||document.hidden||!a.paused||a.error||a.readyState)return;
    a.preload='metadata';
    if(first&&!a.getAttribute('src'))a.src=first.dataset.tune;
  },100),{once:true});
})();
(()=>{
 if(document.documentElement.hasAttribute('data-stored')||location.search.includes('lite=1')||navigator.connection?.saveData)return;const nodes=document.querySelectorAll('img[data-near]');
 function fill(im){
   if(im.closest('.catalogue, .paths, .memory')){
     im._url=im.dataset.near;
     im._preview=im.src;
     im.loading='eager';
   }
   if(im.dataset.choices)im.srcset=im.dataset.choices;
   im.src=im.dataset.near;
   delete im.dataset.near;
 }
 if(!('IntersectionObserver' in window))return nodes.forEach(fill);
 const io=new IntersectionObserver(items=>items.forEach(e=>{
   if(e.isIntersecting){io.unobserve(e.target);fill(e.target)}
 }),{rootMargin:document.querySelector('.opening')?'240px 0px':'365px 0px'});
 const hero=document.querySelector('.opening .glimpse img');
 const lead=document.querySelector('.catalogue [data-id="02"] img[data-near]');
 let active=false;
 const start=()=>{
   if (active) return;
   active=true;
   nodes.forEach(im=>{if(im.dataset.near)io.observe(im)});
 };
 if(lead&&innerWidth<=700){
   lead.addEventListener('load',()=>{if(!lead.currentSrc.startsWith('data:'))start()});
   lead.addEventListener('error',start,{once:true});
   window.addEventListener('input',start,{once:true});
   window.addEventListener('click',start,{once:true});
   io.observe(lead);
   io.observe(nodes[0]);
   window.addEventListener('scroll',start,{once:true,passive:true});
   setTimeout(start,2800);
 }else if(!hero||hero.complete)start();
 else{
   hero.addEventListener('load',start,{once:true});
   hero.addEventListener('error',start,{once:true});
   window.addEventListener('scroll',start,{once:true,passive:true});
   setTimeout(start,3500);
 }
 window.addEventListener('online',()=>{
   for (const im of nodes) if(im.dataset.recover){
    delete im.dataset.recover;
    im.dataset.near=im._url;
    io.observe(im);
   }
 });
})();

;(()=>{
 if(location.protocol==='file:'||!window.isSecureContext||!window.caches)return;
 const root=new URL(document.querySelector('[data-scene]')?'../../':'./',location.href);
 const prefix='szpreview:'+root.href+':';
 const dest=document.querySelector('[data-store]')||document.querySelector('#about');
 if(!dest)return;
 const list=document.createElement('div');dest.append(list);
 async function draw(){
  const allKeys=(await caches.keys()).filter(k=>k.startsWith(prefix));
  const keys=[];
  for(const name of allKeys){
   const id=name.split(':').pop();
   if(!name.startsWith(prefix+'b23297f705df6a:')||!/^(0[1-9]|1\d|2[0-4])$/.test(id))continue;
   const c=await caches.open(name);
   if(await c.match(new URL('scene/'+id+'/',root)) && await c.match(new URL('audio/'+id+'-male.mp3',root)))keys.push(name)
  }
  list.replaceChildren();if(!allKeys.length)return;
  const line=document.createElement('p');line.append('已存景点　');
  for(const name of keys){
   const id=name.split(':').pop();
   if(!/^(0[1-9]|1\d|2[0-4])$/.test(id))continue;
   const a=document.createElement('a');a.textContent='第 '+id+' 景';a.href=new URL('scene/'+id+'/',root);a.style.marginRight='12px';line.append(a)
  }
  if(keys.length)list.append(line);
  if(!document.querySelector('[data-scene]')){
   const btn=document.createElement('button');btn.textContent='清除已存景点';btn.type='button';
   btn.onclick=async()=>{if(confirm('移除本浏览器内所有已存景点及录音？')){
    await Promise.all(allKeys.map(k=>caches.delete(k)));await draw()
   }};
   list.append(btn)
  }
 }
 window.addEventListener('pageshow',()=>draw().catch(()=>{}));
 window.addEventListener('copychange',()=>draw().catch(()=>{}))
})();
