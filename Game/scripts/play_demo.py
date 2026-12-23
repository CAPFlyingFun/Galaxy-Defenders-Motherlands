#!/usr/bin/env python3
"""
play_demo.py -- PLAYS THE WHOLE OPENING DEMO BY ITSELF, as a player who only does what the screen tells them, and writes down
everything that happened. If it gets through, the demo is guided well enough to finish; if not, it says where it stuck.

    python3 scripts/play_demo.py [first scene 1-4] [out folder] [url] [first|third] [pace 1-4] [shy]
    (see story_test.py: a dev server, or the built game served, first)

THE PLAYER (`BOT` below, in the page) knows only what a player sees: the way to the objective (the arrows' own place), the
prompt's word, the panels in front of them. It holds W and turns the view toward the way to go, looks at what is to be
scanned, taps the prompt, picks each symbol on the compare panel until one is right, taps the notice and TRACE on Mary's
terminal, and goes on to the next chapter with the end card's Continue. `shy`: it leaves the optional talks and scans alone.

Written down (play.log in the out folder, and printed): every line said, every objective, who has the player, the camera's
hand-backs, how long it all took; a picture at each new objective, talk, shot and panel; errors; the most draws and triangles.
"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from story_test import StoryTest

BOT = """({ shy }) => {
  const g = window.gdm, s = g.story, log = (window.__log = window.__log || []), shots = (window.__shots = window.__shots || []);
  const began = performance.now(), seen = {}; let peak = { draws: 0, tris: 0 }, last = {}, tapped = 0, stuck = null, tries = {}, wOn = false, round = 1, lost = 0;
  const q = (c) => { const n = document.querySelector(c); return n && !n.hidden && n.offsetParent !== null ? n : null; };
  const say = (kind, what) => { log.push(`${((performance.now() - began) / 1000).toFixed(0).padStart(4)} s  story ${s.now.toFixed(1).padStart(6)}  [${s.control.mode}]  ${kind}  ${what}`); };
  const shot = (name) => { if (!seen[name]) { seen[name] = 1; shots.push(name); } };
  const key = (on) => { if (on === wOn) return; wOn = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: 'w', code: 'KeyW', bubbles: true })); };
  const press = (n) => n.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 77, isPrimary: true }));
  const at = (w) => (typeof w === 'function' ? w() : w);
  const under = g.underground, tunnel = g.tunnel, p = s.player;
  window.__over = false;
  // (how long each frame takes, by what is going on: the test browser is slow, but slower THERE than elsewhere says where a
  //  phone will work hardest)
  const times = (window.__times = {}); let then = performance.now();
  const beat = () => { const t = performance.now(), k = (s.control.owners().join() || (under && under.chamber.inRealm(p.x, p.z) ? 'free in the chamber' : 'free')) + (s.camera.active ? ' (shot)' : ''), e = (times[k] = times[k] || { n: 0, sum: 0, most: 0 }); e.n++; e.sum += t - then; e.most = Math.max(e.most, t - then); then = t; requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
  const tick = () => {
    const now = performance.now(), mode = s.control.mode, info = g.renderer.info.render;
    peak.draws = Math.max(peak.draws, info.calls); peak.tris = Math.max(peak.tris, info.triangles); window.__peak = peak;
    // ---- what is told
    const line = s.talk.line, objective = [document.querySelector('.st-objective-title')?.textContent, document.querySelector('.st-objective-line')?.textContent].join(' · ');
    if ((line?.id ?? '') !== last.line) { last.line = line?.id ?? ''; if (line) { say('says', `${line.who}: ${line.text}   (${line.via ?? 'person'}${s.voices.lengthOf(line.id) ? ', voiced' : ''})`); shot(`line ${line.id}`); } }
    if (objective !== last.objective) { last.objective = objective; say('objective', objective); shot(`objective ${objective.slice(0, 40)}`); }
    const owners = s.control.owners().join(); if (owners !== last.owners) { last.owners = owners; say('held by', owners || 'nobody'); if (owners) shot(`held ${owners}`); }
    const kept = localStorage.getItem('gdm.story'), step = kept ? JSON.parse(kept).step : ''; if (step !== last.step) { last.step = step; say('checkpoint', step); }
    // ---- the end card
    const buttons = [...document.querySelectorAll('.st-card-button')].filter((b) => b.offsetParent);
    if (buttons.length) { key(false); if (!last.card) { last.card = now; say('card', document.querySelector('.st-card').innerText.replace(/\\n+/g, ' | ')); shot('card ' + buttons.length); } if (now - last.card > 4000) { window.__over = buttons.map((b) => b.textContent); clearInterval(timer); } return; }
    if (now - tapped < 900) return;
    // ---- the panels
    const row = [...document.querySelectorAll('.st-compare-row')].find((r) => r.offsetParent);
    if (row) { key(false); const rows = [...document.querySelectorAll('.st-compare-row')], k = rows.indexOf(row), all = [...row.querySelectorAll('.st-compare-choice')]; if (row.classList.contains('is-solved')) return; const n = (tries[k] = (tries[k] ?? -1) + 1); say('panel', `dial ${k + 1}, pick ${n % all.length + 1}`); press(all[n % all.length]); shot(`compare ${k} ${n}`); tapped = now + 700; return; }
    if (q('.tm-panel')) {
      key(false);
      const action = q('.tm-action'), notice = q('.tm-notice');
      if (action && s.control.mode !== 'x') { shot('terminal signal'); say('panel', `tap ${action.textContent}`); press(action); tapped = now + 2500; }
      else if (notice && !q('.tm-signal')) { shot('terminal notice'); say('panel', 'tap the notice'); press(notice); tapped = now + 2500; }
      else shot('terminal');
      return;
    }
    if (s.overlay.displayOpen) { key(false); last.display = last.display ?? now; shot('display ' + objective.slice(-12)); if (now - last.display > 3500) { s.overlay.closeDisplay(); last.display = null; tapped = now; } return; }
    last.display = null;
    if (mode !== 'free' && mode !== 'walk') { key(false); return; }
    // ---- where to
    const way = s.waypoint, word = s.promptWord(), scans = [...s.scanner.items.values()].filter((i) => !s.isScanned(i.id));
    let look = null, go = null, pitch = 0;
    const far = (o) => Math.hypot(o.x - p.x, o.z - p.z);
    if (way) go = { x: way.x, z: way.z };
    // something to scan close by (all of them, or only the one asked for)
    const item = scans.filter((i) => far(i.at) < 4.2 && (!shy || (way && Math.hypot(i.at.x - way.x, i.at.z - way.z) < 3.5))).sort((a, b) => far(a.at) - far(b.at))[0];
    const inside = under && under.chamber.inRealm(p.x, p.z);
    if (item) { const front = { x: item.at.x + item.facing.x * 1.7, z: item.at.z + item.facing.z * 1.7 }; look = item.at; go = far(front) > 0.7 ? front : null; if (!go || word === 'SCAN') go = null; }
    // things on the prompt: the talks once each, the belt's rack never
    const offered = [...s.things.offered.values()].filter((o) => !/BELT/.test(o.word));
    if (!item) {
      const talk = !shy && mode === 'free' && offered.filter((o) => o.word === 'TALK' && !seen['did ' + o.id]).map((o) => ({ o, a: at(o.at) })).filter(({ a }) => far(a) < 9).sort((a, b) => far(a.a) - far(b.a))[0];
      if (talk && !(mode === 'walk')) { go = { x: talk.a.x, z: talk.a.z }; if (far(talk.a) < 1.7) { go = null; look = talk.a; } }
      else { const near = offered.map((o) => at(o.at)).filter((a) => far(a) < 2.6).sort((a, b) => far(a) - far(b))[0]; if (near && (!go || far(go) < 1.2)) { look = near; if (go && far(go) < 0.8) go = null; } }
    }
    if (word && !/BELT/.test(word) && !(shy && word === 'TALK')) {
      const near = s.things.near; if (near) seen['did ' + near.id] = 1;
      say('tap', word); shot('prompt ' + word); key(false); s.act(); tapped = now + 600; return;
    }
    let to = go;
    if (go && tunnel && !inside) {
      // along the winding passage
      const here = tunnel.sOf(p.x, p.z), there = under.passageTarget(p.x, p.z, go) ?? tunnel.sOf(go.x, go.z);
      if (Math.abs(there - here) > 3) { const o = tunnel.pointAt(Math.max(0, Math.min(tunnel.length, here + Math.sign(there - here) * 2.6)), { x: 0, z: 0, tx: 0, tz: 0 }); to = { x: o.x, z: o.z }; }
    } else if (go && inside && mode !== 'walk') {
      // round the column, not through it
      const c = under.chamber.centre, dx = go.x - p.x, dz = go.z - p.z, l = Math.hypot(dx, dz) || 1, t = ((c.x - p.x) * dx + (c.z - p.z) * dz) / (l * l);
      if (t > 0.05 && t < 0.95) { const nx = p.x + dx * t - c.x, nz = p.z + dz * t - c.z, off = Math.hypot(nx, nz); if (off < 4) { const k = off > 0.2 ? 1 : 0, ux = k ? nx / off : -dz / l, uz = k ? nz / off : dx / l; to = { x: c.x + ux * 5, z: c.z + uz * 5 }; } }
    }
    if (to) {
      let yaw = Math.atan2(to.x - p.x, to.z - p.z);
      // (no headway: a little to one side for a moment, then the other)
      if (!stuck || Math.hypot(p.x - stuck.x, p.z - stuck.z) > 0.35) stuck = { x: p.x, z: p.z, t: now };
      const held = now - stuck.t; if (held > 2500) { yaw += round * 0.9; if (held > 4500) { round = -round; stuck = { x: p.x, z: p.z, t: now }; lost++; if (lost % 10 === 0) say('STUCK', `at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} on the way to ${go.x.toFixed(1)}, ${go.z.toFixed(1)}`); } }
      g.rig.faceAtOnce(yaw, pitch); key(true);
    } else {
      key(false);
      if (look) { const eye = p.eye; g.rig.faceAtOnce(Math.atan2(look.x - p.x, look.z - p.z), Math.atan2(look.y - eye.y, Math.max(0.3, far(look)))); }
    }
  };
  const timer = setInterval(() => { try { tick(); } catch (e) { say('BOT ERROR', String(e.stack || e)); clearInterval(timer); window.__over = ['bot']; } }, 90);
}"""


def play(t, out, log, shy=False, minutes=25):
    """Let it play until a card with buttons is up; returns the buttons' words."""
    t.page.set_default_timeout(180000)
    t.js(BOT, {'shy': shy})
    end, n = time.time() + minutes * 60, 0
    while time.time() < end:
        got = t.js("() => ({ log: window.__log.splice(0), shots: window.__shots.splice(0), over: window.__over })")
        for line in got['log']: print(line, flush=True); log.write(line + '\n')
        if got['shots']:
            global N
            N += 1; name = f"{N:03d} {'+'.join(got['shots'])}".replace('/', '-').replace("'", '')[:110]
            t.shot(f'{out}/{name}.jpg')
        log.flush()
        if got['over']: break
        time.sleep(0.25)
    else: print('OUT OF TIME', t.state(), flush=True)
    print('the most in a frame:', t.js('() => window.__peak'), ' errors:', t.errors, flush=True)
    for k, e in sorted(t.js('() => window.__times').items(), key=lambda x: -x[1]['sum'] / x[1]['n']):
        line = f"{e['sum'] / e['n'] / 1000:6.2f} s a frame, {e['most'] / 1000:5.1f} at most, {e['n']:4d} frames   {k}"; print(line, flush=True); log.write(line + '\n')
    log.write(f"peak {t.js('() => window.__peak')} errors {t.errors}\n")
    return got['over']


N = 0


def main():
    a = sys.argv[1:] + [''] * 6
    first, out, url = int(a[0] or 1), a[1] or '/tmp/story/play', a[2] or 'http://localhost:5173/'
    view, pace, shy = a[3] or 'first', a[4] or '3', a[5] == 'shy'
    os.makedirs(out, exist_ok=True)
    with open(f'{out}/play.log', 'w') as log, StoryTest(scene=first if first > 1 else None, url=url, extra=f'view={view}&pace_cap={pace}') as t:
        print(f'loaded in {t.loaded:.0f} s', flush=True)
        over = play(t, out, log, shy)
        if first < 4 and over and 'Continue' in over:
            t.button('Continue'); t.ready(has='hq'); print('MARY', flush=True)
            over = play(t, out, log, shy)
        print('THE END' if over else 'DID NOT GET THROUGH', over, flush=True)


if __name__ == '__main__': main()
