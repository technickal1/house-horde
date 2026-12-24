# Every sprite in the game: name, atlas, size in pixels, how many units fit across, what is in the middle (x, z), outline in pixels, and what builds it.
import food
from functools import partial as go
FOODS, SAUCES = ('chicken', 'corn', 'mushroom'), ('sweet', 'spicy', 'plain')
def fill(add):
    for f in FOODS:
        for g in (0, 1, 2): add(f'{f}-{g}', 'food', 224, 1.4, (0, 0), 7, go(food.piece, f, g))
        for s in SAUCES: add(f'{f}-{s}', 'food', 224, 1.4, (0, 0), 7, go(food.piece, f, 2, s))
        add(f'{f}-burnt', 'food', 224, 1.4, (0, .04), 7, go(food.burnt, f))
        add(f'{f}-raw', 'food', 224, 2.6, (0, 0), 7, go(food.raw, f))
        for k in range(8): add(f'{f}-cut{k}', 'food', (680, 230), 6.8, (0, 0), 6, go(food.whole, f, (k & 1, k >> 1 & 1, k >> 2 & 1)))
    add('sweet', 'food', 224, 2.4, (0, .15), 7, food.honey_pot); add('spicy', 'food', 224, 2.4, (0, .1), 7, food.chilli_pepper); add('plain', 'food', 224, 2.2, (0, 0), 7, food.salt_shaker)
    import things as t, folk
    for n in folk.FOLK:
        for mood in (0, 1, 2): add(f'{n}-{mood}', 'folk', 280, 3.1, (0, .97), 6, go(folk.who, n, mood))
        add(f'{n}-wave', 'folk', 280, 3.1, (0, .97), 6, go(folk.who, n, 2, 'wave')); add(f'{n}-shrug', 'folk', 280, 3.1, (0, .97), 6, go(folk.who, n, 1, 'shrug'))
    big = lambda n, w, mid, b, px=224: add(n, 'things', px, w, mid, 7, b)
    big('knife', 3.8, (0, 0), t.knife, 288); big('brush', 3.7, (0, .2), t.brush, 288); big('flame', 2.9, (0, .2), t.flame); big('cloche', 2.9, (0, .12), t.cloche); big('plate', 2.6, (0, .05), t.plate); big('coin', 2.3, (0, 0), t.coin, 160)
    big('star', 2.75, (0, .02), t.star, 288); big('star-off', 2.75, (0, .02), go(t.star, False), 288); big('sparkle', 3.2, (.1, .1), t.sparkle, 160); add('moon', 'things', 224, 2.12, (0, 0), 0, t.moon); big('lantern', 3.4, (0, .1), t.lantern); add('bulb', 'things', 64, 2.2, (0, .1), 3, t.bulb)
    big('cuttingboard', 3.0, (0, 0), t.cuttingboard, (224, 160)); big('grill', 4.1, (0, 0), t.grill, (320, 200)); big('saucetray', 2.9, (0, 0), t.saucetray, (224, 128))
    for k in range(6): big(f'jar-{k}', 2.6, (0, -.02), go(t.jar, k), (224, 260))
    big('bell', 3.2, (0, .1), t.bell, 160); big('arrows', 2.95, (0, 0), t.arrows, 160); big('sound-on', 2.6, (-.05, 0), go(t.speaker, True), 160); big('sound-off', 2.6, (0, 0), go(t.speaker, False), 160); big('question', 2.8, (0, .15), t.question, 160)
    big('pointer', 3.1, (-.05, -.1), t.pointer); big('hand', 3.2, (.05, 0), t.wave, 160); big('tick', 2.4, (0, .05), t.tick, 128); big('robot', 2.5, (0, .15), t.robot, 192); big('helper', 3.0, (.05, .15), go(t.robot, True)); add('smoke', 'things', 160, 2.1, (0, 0), 0, food.smoke); big('bin', 2.75, (.32, -.05), t.bin_, 160)
    import scene as c
    add('logo', 'things', (1100, 456), 11.8, (0, 0), 9, c.logo)
    wide = lambda n, size, w, b, mid=(0, 0): add(n, 'scene', size, w, mid, 0, b)
    wide('street', (1400, 560), 14, c.street, (0, 2.0)); wide('counter', (1400, 424), 14, c.counter); wide('roof', (1400, 100), 14, c.roof); wide('post', (60, 640), .6, c.post)
    wide('board', (480, 336), 4.8, c.board); wide('tray', (480, 336), 4.8, c.tray); wide('dish', (300, 336), 3.0, c.dish); wide('coals', (480, 480), 4.0, c.coals)
    add('stick', 'food', (980, 40), 9.8, (0, 0), 6, c.stick)
    add('skewer', 'food', (300, 40), 1.875, (0, 0), 7, c.short_stick)
