#!/usr/bin/env python3
"""
story_test.py -- PLAYS THE STORY IN A BROWSER, FOR TESTS: one helper every test of the opening demo uses.

    from story_test import StoryTest
    with StoryTest(scene=2) as t:            # ?map=prologue&scene=2 on the dev server (or url=... for the built game)
        t.fast(6)                            # the story's clock six times as fast (the test browser draws 1-3 frames a second)
        t.until("t.objective.includes('INVESTIGATE')")
        t.stand(12.0, 93.0, face=(10, 95))   # put the player there, turned to a spot
        t.tap()                              # the prompt (SCAN, TALK, HELP LENA...)
        t.shot('/tmp/story/chamber.jpg')
        print(t.state())

`t` in `until` is `state()` below. Start the dev server first: GDM_NO_HMR=1 npx vite --port 5173 --strictPort (use your own
port and pass url=). Two processors, no graphics chip: ONE browser at a time on this machine, so a test takes its turn: it
waits for LOCK, and lets it go as it closes. Anything else that opens a browser (a bake, an export) takes the same turn:
`flock /tmp/gdm-browser.lock <command>`. Keep a turn under about five minutes.
"""
import fcntl, json, os, time
from playwright.sync_api import sync_playwright

LOCK = '/tmp/gdm-browser.lock'
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required']
STATE = """() => { const g = window.gdm; if (!g || !g.story) return null; const s = g.story, q = (c) => { const n = document.querySelector(c); return n && n.checkVisibility() ? n.textContent : ''; };
  const p = s.player; return { now: +s.now.toFixed(1), elapsed: +g.elapsed.toFixed(1), mode: s.control.mode, owners: s.control.owners(), prompt: s.promptWord(), who: q('.st-sub-who'), line: q('.st-sub-text'),
  objective: q('.st-objective-title'), under: q('.st-objective-line'), display: s.overlay.displayOpen, card: q('.st-card'), x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(2), view: +p.viewYaw.toFixed(2),
  shot: s.camera.active, cast: Object.fromEntries([...s.cast].map(([k, m]) => [k, { x: +m.x.toFixed(1), z: +m.z.toFixed(1), shown: m.shown }])), done: s.quest.done, flags: s.flags.all(),
  draws: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, saved: localStorage.getItem('gdm.story') }; }"""


class StoryTest:
    def __init__(self, scene=None, step=None, url='http://localhost:5173/', size=(932, 430), extra='', keep=None):
        q = ['map=prologue', 'debug=1', 'step_max=0.25', 'lab=0']
        if scene: q.append(f'scene={scene}')
        if step: q.append(f'step={step}')
        if extra: q.append(extra)
        self.url, self.size, self.keep = url + '?' + '&'.join(q), size, keep or {}
        self.errors = []

    def __enter__(self):
        self.turn = open(LOCK, 'w')
        fcntl.flock(self.turn, fcntl.LOCK_EX)
        self.p = sync_playwright().start()
        self.browser = self.p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        self.context = self.browser.new_context(viewport={'width': self.size[0], 'height': self.size[1]}, has_touch=True, service_workers='block')
        self.page = self.context.new_page()
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.page.on('requestfailed', lambda r: self.errors.append('failed ' + r.url))
        self.open()
        return self

    def open(self, wait=240):
        """Open (or open again) and wait until the first frame of play."""
        if self.keep:
            # (once: the pages it opens after this one keep what the game wrote)
            self.page.add_init_script("if (!sessionStorage.getItem('kept')) { sessionStorage.setItem('kept', '1'); " + ''.join(f'localStorage.setItem({json.dumps(a)}, {json.dumps(b)});' for a, b in self.keep.items()) + ' }')
            self.keep = {}
        began = time.time()
        self.page.goto(self.url, wait_until='domcontentloaded')
        self.ready(wait)
        self.loaded = time.time() - began

    def ready(self, wait=240, has='story'):
        """Until the game plays (after a restart of its own too: `has`: what the next start must have, 'hq' for Mary's)."""
        self.page.wait_for_function(f'() => window.gdm && window.gdm.pause && window.gdm.{has} && window.gdm.elapsed > 0.05', timeout=wait * 1000)

    def __exit__(self, *a):
        for f in (self.context.close, self.browser.close, self.p.stop):
            try: f()
            except Exception: pass
        self.turn.close()

    def js(self, code, arg=None): return self.page.evaluate(code, arg)
    def state(self): return self.js(STATE)
    def fast(self, times): self.js('(k) => { window.gdm.story.timeScale = k; }', times)

    def until(self, test, seconds=90):
        """Wait until this is true of `t` (the state above); says where it was if it never is."""
        end = time.time() + seconds
        while time.time() < end:
            if self.js(f'() => {{ const t = ({STATE})(); return !!t && !!({test}); }}'): return True
            time.sleep(0.15)
        raise TimeoutError(f'never: {test}\n{json.dumps(self.state(), indent=1)}\n{self.errors[-5:]}')

    def stand(self, x, z, yaw=None, face=None):
        """Put the player at (x, z), facing a yaw or a spot (the view too)."""
        self.js("""([x, z, yaw, face]) => { const p = window.gdm.story.player, w = face ? Math.atan2(face[0] - x, face[1] - z) : yaw; p.place({ x, z, yaw: w ?? p.yaw }); if (w !== null && w !== undefined) p.setView(w); }""", [x, z, yaw, face])

    def tap(self): self.js('() => window.gdm.story.act()')
    def close_display(self): self.js('() => window.gdm.story.overlay.closeDisplay()')
    def button(self, label): self.page.locator('.st-card-button', has_text=label).first.dispatch_event('pointerdown')

    def shot(self, path, frames=2):
        """A picture of the screen after a couple more frames."""
        os.makedirs(os.path.dirname(path), exist_ok=True)
        self.js('(n) => new Promise((done) => { const f = () => (--n < 0 ? done(true) : requestAnimationFrame(f)); f(); })', frames)
        self.page.screenshot(path=path, type='jpeg', quality=85)
        return path
