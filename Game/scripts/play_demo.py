#!/usr/bin/env python3
"""
play_demo.py -- PLAYS THE WHOLE OPENING DEMO, start to end, as a player would, and says where it stops if it does.

    python3 scripts/play_demo.py [first scene 1-4] [out folder] [url]      (see story_test.py: start the dev server first)

It stands the player where each thing is done and taps the prompt; pictures of each moment go to the out folder. The story's
clock runs several times as fast. Each scene's part is a function, so a test of one scene can call it alone.
"""
import sys, time
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from story_test import StoryTest


def read(t, js): return t.js('() => { const g = window.gdm; return ' + js + '; }')


def before(t, thing, out=2.0):
    """In front of something with `at` and `facing`, looking at it."""
    x, z, ax, az = read(t, f"(() => {{ const m = {thing}; return [m.at.x + m.facing.x * {out}, m.at.z + m.facing.z * {out}, m.at.x, m.at.z]; }})()")
    t.stand(x, z, face=(ax, az))


def along(t, s):
    """At `s` metres along the passage, looking on along it."""
    x, z, ax, az = read(t, f"(() => {{ const p = g.tunnel.pointAt({s}, {{ x: 0, z: 0, tx: 0, tz: 0 }}); return [p.x, p.z, p.x + p.tx, p.z + p.tz]; }})()")
    t.stand(x, z, face=(ax, az))


def scan(t, thing, out=2.2):
    before(t, thing, out)
    t.until("t.prompt === 'SCAN'", 60); t.tap(); t.until('t.display', 60); t.close_display()


def scene1(t, shots):
    t.until("t.objective.includes('REJOIN')", 240); t.shot(f'{shots}/1-passage.jpg')
    wall = "g.tunnel.markings.find((k) => k.id === 'markingA')"
    s = read(t, wall + '.s'); along(t, s - 5)
    t.until("t.flags['said.s1-wall']", 240); scan(t, wall, 2.0); t.shot(f'{shots}/1-wall.jpg')
    t.until("t.flags['said.s1-tremor1']", 240)
    along(t, 70)
    t.until("t.flags['said.s1-tremor2']", 240)
    along(t, read(t, 'g.tunnel.crackFrom') - 3)
    t.until("t.flags['said.s1-gap'] || t.under.includes('gap')", 240); t.shot(f'{shots}/1-gap.jpg')
    x, z, yaw = read(t, '(() => { const e = g.underground.chamber.entry; return [e.x, e.z, e.yaw]; })()'); t.stand(x, z, yaw=yaw)


def scene2(t, shots):
    t.until("t.objective.includes('INVESTIGATE') && t.mode === 'free'", 240); t.shot(f'{shots}/2-chamber.jpg')
    for k in range(3): scan(t, f'g.underground.chamber.symbols[{k}]', 2.4)
    t.until("t.under.includes('mechanism')", 240)
    x, z, ax, az = read(t, "(() => { const c = g.underground.chamber, m = c.mechanismAt, dx = m.x - c.centre.x, dz = m.z - c.centre.z, d = Math.hypot(dx, dz); return [m.x + dx / d * 1.4, m.z + dz / d * 1.4, m.x, m.z]; })()")
    t.stand(x, z, face=(ax, az)); t.until("t.prompt === 'EXAMINE'", 60); t.tap(); t.until('t.display', 60); t.close_display()
    t.stand(x, z, face=(ax, az)); t.until("t.prompt === 'COMPARE'", 240); t.tap(); time.sleep(0.5); t.shot(f'{shots}/2-compare.jpg')
    # (each row: a near-match first, then the right one, by its own label)
    for row, right in enumerate(('S-205', 'S-418', 'S-101')):
        line = t.page.locator('.st-compare-row').nth(row)
        for wanted in (False, True):
            for b in line.locator('.st-compare-choice').all():
                if (right in b.inner_text()) == wanted: b.dispatch_event('pointerdown'); break
    t.until("t.flags['said.s2-solved'] || t.objective.includes('EXIT')", 240)


def scene3(t, shots):
    t.until("t.objective.includes('REACH THE EXIT')", 300); t.shot(f'{shots}/3-run.jpg')
    # (toward the doorway, a few steps at a time, helping whoever the prompt says)
    for _ in range(80):
        s = t.state()
        if 'ANOTHER' in s['objective']: break
        if s['prompt'] and 'HELP' in s['prompt']: t.tap()
        if s['mode'] in ('free', 'walk'):
            t.js("""() => { const g = window.gdm, d = g.underground.chamber.doorAt, p = g.story.player, a = Math.atan2(d.x - p.x, d.z - p.z), l = Math.hypot(d.x - p.x, d.z - p.z); if (l > 2) { p.place({ x: p.x + Math.sin(a) * 0.6, z: p.z + Math.cos(a) * 0.6, yaw: a }); p.setView(a); } }""")
        time.sleep(0.4)
    t.until("t.objective.includes('ANOTHER')", 300); t.shot(f'{shots}/3-arch.jpg')
    t.until("window.gdm.underground.chamber.archOpen", 240)
    x, z, ax, az = read(t, '(() => { const c = g.underground.chamber; return [c.ledgeEdgeAt.x - c.archOut.x * 1.2, c.ledgeEdgeAt.z - c.archOut.z * 1.2, c.ledgeEdgeAt.x + c.archOut.x, c.ledgeEdgeAt.z + c.archOut.z]; })()')
    t.stand(x, z, face=(ax, az)); t.until("t.flags['said.s3-ledge'] || t.line.includes('What is this place')", 240); t.shot(f'{shots}/3-ledge.jpg')
    t.until("t.card.length > 0", 300); t.shot(f'{shots}/3-title.jpg')


def scene4(t, shots):
    t.until("t.objective.includes('REPORTS')", 300); t.shot(f'{shots}/4-office.jpg')
    x, z, ax, az = read(t, '(() => { const k = g.hq.terminal; return [k.standAt.x, k.standAt.z, k.at.x, k.at.z]; })()')
    t.stand(x, z, face=(ax, az)); t.until("t.prompt === 'READ REPORTS'", 60); t.tap(); time.sleep(0.6); t.shot(f'{shots}/4-reports.jpg'); t.close_display()
    t.until("t.card.length > 0", 300); t.shot(f'{shots}/4-end.jpg')


def main():
    first = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    shots = sys.argv[2] if len(sys.argv) > 2 else '/tmp/story/play'
    url = sys.argv[3] if len(sys.argv) > 3 else 'http://localhost:5173/'
    if first <= 3:
        # (scene 1 from nothing kept, not as a test start: so its checkpoints are written, and Continue goes on to Mary)
        with StoryTest(scene=first if first > 1 else None, url=url) as t:
            print(f'loaded in {t.loaded:.0f} s'); t.fast(6)
            for k, scene in ((1, scene1), (2, scene2), (3, scene3)):
                if k >= first: scene(t, shots); print(f'scene {k} done', t.state()['done'], t.errors, flush=True)
            t.button('Continue')
            t.ready(has='hq')
            t.fast(6); scene4(t, shots); print('scene 4 done', t.state()['done'], t.errors)
    else:
        with StoryTest(scene=4, url=url) as t: t.fast(6); scene4(t, shots); print('scene 4 done', t.state()['done'], t.errors)


if __name__ == '__main__': main()
