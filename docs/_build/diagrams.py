"""Generates the report diagrams as SVG (ER diagrams, use case diagram, system flow).
Run:  python diagrams.py   → writes ./svg/*.svg ; render.ps1/bash renders them to ../img/*.png"""
import math, os, html

OUT = os.path.join(os.path.dirname(__file__), 'svg')
os.makedirs(OUT, exist_ok=True)
INK = '#1C1A17'
FONT = "Arial, Helvetica, sans-serif"
esc = html.escape


class Canvas:
    def __init__(s, w, h):
        s.w, s.h, s.parts = w, h, []

    def add(s, x):
        s.parts.append(x)

    def text(s, x, y, t, size=14, weight='normal', anchor='middle', fill=INK, italic=False, underline=False):
        st = ' font-style="italic"' if italic else ''
        ud = ' text-decoration="underline"' if underline else ''
        s.add(f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" fill="{fill}"{st}{ud}>{esc(t)}</text>')

    def line(s, x1, y1, x2, y2, w=1.6, dash=None, double=False):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        if double:
            dx, dy = x2 - x1, y2 - y1
            L = math.hypot(dx, dy) or 1
            ox, oy = -dy / L * 2.6, dx / L * 2.6
            for k in (1, -1):
                s.add(f'<line x1="{x1+ox*k:.1f}" y1="{y1+oy*k:.1f}" x2="{x2+ox*k:.1f}" y2="{y2+oy*k:.1f}" stroke="{INK}" stroke-width="{w}"{d}/>')
        else:
            s.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{INK}" stroke-width="{w}"{d}/>')

    def save(s, name):
        body = '\n'.join(s.parts)
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{s.w}" height="{s.h}" viewBox="0 0 {s.w} {s.h}"><rect width="100%" height="100%" fill="#ffffff"/>\n{body}\n</svg>'
        open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(svg)


# ───────────────────────────── ER diagrams ─────────────────────────────
ROW, HEAD, PADB = 19, 30, 8


class Ent:
    def __init__(s, name, cx, top, attrs, pk=(), weak=False, w=230, partial=(), ref=False):
        s.name, s.cx, s.top, s.attrs, s.pk, s.weak, s.w, s.partial, s.ref = name, cx, top, attrs, set(pk), weak, w, set(partial), ref
        s.h = HEAD + ROW * len(attrs) + PADB
        s.x0, s.x1, s.y0, s.y1 = cx - w / 2, cx + w / 2, top, top + s.h
        s.cy = top + s.h / 2

    def draw(s, c):
        dash = ' stroke-dasharray="7 4"' if s.ref else ''
        c.add(f'<rect x="{s.x0}" y="{s.y0}" width="{s.w}" height="{s.h}" fill="#ffffff" stroke="{INK}" stroke-width="2"{dash}/>')
        if s.weak:
            c.add(f'<rect x="{s.x0+5}" y="{s.y0+5}" width="{s.w-10}" height="{s.h-10}" fill="none" stroke="{INK}" stroke-width="1.4"/>')
        c.add(f'<rect x="{s.x0+ (6 if s.weak else 1)}" y="{s.y0+(6 if s.weak else 1)}" width="{s.w-(12 if s.weak else 2)}" height="{HEAD-(6 if s.weak else 1)}" fill="#F1F7C6"/>')
        c.line(s.x0 + (5 if s.weak else 0), s.y0 + HEAD, s.x1 - (5 if s.weak else 0), s.y0 + HEAD, w=1.4)
        c.text(s.cx, s.y0 + 20, s.name, size=14, weight='bold')
        for i, a in enumerate(s.attrs):
            y = s.y0 + HEAD + 15 + i * ROW
            if a in s.partial:
                # partial key of a weak entity: dashed underline
                c.text(s.x0 + 14, y, a, size=13, anchor='start')
                tw = len(a) * 6.9
                c.add(f'<line x1="{s.x0+14}" y1="{y+3}" x2="{s.x0+14+tw:.1f}" y2="{y+3}" stroke="{INK}" stroke-width="1.2" stroke-dasharray="3 2"/>')
            else:
                c.text(s.x0 + 14, y, a, size=13, anchor='start', underline=a in s.pk, weight='bold' if a in s.pk else 'normal')

    def edge(s, tx, ty):
        """Point where the segment from the box centre to (tx,ty) leaves the box."""
        dx, dy = tx - s.cx, ty - s.cy
        if dx == 0 and dy == 0:
            return s.cx, s.cy
        sx = (s.w / 2) / abs(dx) if dx else 1e9
        sy = (s.h / 2) / abs(dy) if dy else 1e9
        k = min(sx, sy)
        return s.cx + dx * k, s.cy + dy * k


def diamond(c, x, y, label, ident=False, w=None, h=48):
    w = w or max(96, len(label) * 8.6 + 34)
    pts = f'{x},{y-h/2} {x+w/2},{y} {x},{y+h/2} {x-w/2},{y}'
    c.add(f'<polygon points="{pts}" fill="#FFE3EA" stroke="{INK}" stroke-width="2"/>')
    if ident:
        k = 7
        pts2 = f'{x},{y-h/2+k*0.62} {x+w/2-k},{y} {x},{y+h/2-k*0.62} {x-w/2+k},{y}'
        c.add(f'<polygon points="{pts2}" fill="none" stroke="{INK}" stroke-width="1.4"/>')
    c.text(x, y + 4.5, label, size=12.5, weight='bold')
    return w, h


def diamond_edge(x, y, w, h, tx, ty):
    dx, dy = tx - x, ty - y
    if dx == 0 and dy == 0:
        return x, y
    k = 1 / (abs(dx) / (w / 2) + abs(dy) / (h / 2))
    return x + dx * k, y + dy * k


def card(c, x1, y1, x2, y2, label, frac=0.32):
    """Cardinality label near (x1,y1) on the way to (x2,y2), pushed off the line."""
    dx, dy = x2 - x1, y2 - y1
    L = math.hypot(dx, dy) or 1
    px, py = x1 + dx * min(frac, 26 / L * 1.0 + 0.0) if L < 80 else x1 + dx * (24 / L), y1 + dy * (24 / L)
    px, py = x1 + dx * (24 / L), y1 + dy * (24 / L)
    ox, oy = -dy / L * 12, dx / L * 12
    c.add(f'<rect x="{px+ox-9:.1f}" y="{py+oy-10:.1f}" width="18" height="17" rx="3" fill="#ffffff"/>')
    c.text(px + ox, py + oy + 4.5, label, size=14, weight='bold')


def rel(c, E, name, a, b, at, ca, cb, ta=False, tb=False, ident=False, attrs=(), attr_side='right', via_a=None, via_b=None):
    x, y = at
    w, h = diamond(c, x, y, name, ident)
    for ent, crd, total, via in ((E[a], ca, ta, via_a), (E[b], cb, tb, via_b)):
        pts = list(via or [])
        # target for the entity end: first waypoint (or the diamond)
        tgt = pts[0] if pts else (x, y)
        ex, ey = ent.edge(*tgt)
        chain = [(ex, ey)] + pts
        last = chain[-1]
        dx_, dy_ = diamond_edge(x, y, w, h, *last)
        chain.append((dx_, dy_))
        for (p, q) in zip(chain, chain[1:]):
            c.line(p[0], p[1], q[0], q[1], double=total)
        card(c, ex, ey, chain[1][0], chain[1][1], crd)
    # relationship attributes as ovals
    for i, at_ in enumerate(attrs):
        rw = max(70, len(at_) * 7.4 + 22)
        if attr_side == 'right':
            ax, ay = x + w / 2 + 24 + rw / 2, y - (len(attrs) - 1) * 15 + i * 30
        elif attr_side == 'left':
            ax, ay = x - w / 2 - 24 - rw / 2, y - (len(attrs) - 1) * 15 + i * 30
        elif attr_side == 'below':
            ax, ay = x - (len(attrs) - 1) * (rw / 2 + 6) + i * (rw + 12), y + h / 2 + 34
        else:  # above
            ax, ay = x - (len(attrs) - 1) * (rw / 2 + 6) + i * (rw + 12), y - h / 2 - 34
        sx, sy = diamond_edge(x, y, w, h, ax, ay)
        c.line(sx, sy, ax - (rw / 2 if attr_side == 'right' else -rw / 2 if attr_side == 'left' else 0), ay if attr_side in ('right', 'left') else ay + (-13 if attr_side == 'below' else 13), w=1.2)
        c.add(f'<ellipse cx="{ax:.1f}" cy="{ay:.1f}" rx="{rw/2:.1f}" ry="13" fill="#ffffff" stroke="{INK}" stroke-width="1.4"/>')
        c.text(ax, ay + 4.3, at_, size=12)


def legend(c, x, y, items_extra=()):
    c.add(f'<rect x="{x}" y="{y}" width="430" height="128" fill="#FAFAF7" stroke="{INK}" stroke-width="1.2"/>')
    c.text(x + 12, y + 20, 'Notation', size=13, weight='bold', anchor='start')
    c.add(f'<rect x="{x+12}" y="{y+32}" width="34" height="18" fill="#fff" stroke="{INK}" stroke-width="1.6"/>')
    c.text(x + 54, y + 46, 'Entity (PK bold + underlined)', size=12, anchor='start')
    c.add(f'<rect x="{x+12}" y="{y+60}" width="34" height="18" fill="#fff" stroke="{INK}" stroke-width="1.6"/><rect x="{x+15}" y="{y+63}" width="28" height="12" fill="none" stroke="{INK}" stroke-width="1"/>')
    c.text(x + 54, y + 74, 'Weak entity (partial key dashed)', size=12, anchor='start')
    c.add(f'<polygon points="{x+29},{y+88} {x+46},{y+97} {x+29},{y+106} {x+12},{y+97}" fill="#FFE3EA" stroke="{INK}" stroke-width="1.4"/>')
    c.text(x + 54, y + 102, 'Relationship (double = identifying)', size=12, anchor='start')
    c.line(x + 250, y + 41, x + 290, y + 41, double=True)
    c.text(x + 298, y + 46, 'Total participation', size=12, anchor='start')
    c.line(x + 250, y + 69, x + 290, y + 69)
    c.text(x + 298, y + 74, 'Partial participation', size=12, anchor='start')
    c.add(f'<ellipse cx="{x+270}" cy="{y+97}" rx="20" ry="9" fill="#fff" stroke="{INK}" stroke-width="1.2"/>')
    c.text(x + 298, y + 102, 'Relationship attribute', size=12, anchor='start')
    for i, t in enumerate(items_extra):
        c.text(x + 12, y + 122 + i * 16, t, size=11, anchor='start', italic=True)


def er_core():
    c = Canvas(1900, 1230)
    A, B, C, D = 40, 400, 735, 960
    E = {}
    def add(e): E[e.name] = e
    add(Ent('ROLE', 150, A + 40, ['role_id', 'role_name'], pk=['role_id'], w=190))
    add(Ent('A_R_PROFESSIONAL', 560, A, ['anr_id', 'specialization', 'created_at'], pk=['anr_id'], w=230))
    add(Ent('MANAGER', 960, A + 20, ['manager_id', 'created_at'], pk=['manager_id'], w=200))
    add(Ent('ACCOUNT_GROWTH_HISTORY', 1370, A + 20, ['recorded_at', 'follower_count'], weak=True, partial=['recorded_at'], w=270))
    add(Ent('ENGAGEMENT_METRICS', 1740, A, ['metric_id', 'likes', 'comments', 'shares', 'views', 'saves', 'recorded_at'], pk=['metric_id'], w=230))
    add(Ent('USER', 560, B - 20, ['user_id', 'name', 'email', 'password_hash', 'created_at'], pk=['user_id'], w=210))
    add(Ent('CREATOR', 960, B, ['creator_id', 'category', 'bio', 'created_at'], pk=['creator_id'], w=200))
    add(Ent('SOCIAL_ACCOUNT', 1370, B - 20, ['account_id', 'platform', 'username', 'followers', 'last_synced_at', 'created_at'], pk=['account_id'], w=220))
    add(Ent('CONTENT', 1740, B - 20, ['content_id', 'content_type', 'caption', 'posted_at', 'source_post_id', 'created_at'], pk=['content_id'], w=220))
    add(Ent('BRAND', 150, C, ['brand_id', 'name', 'industry', 'created_at'], pk=['brand_id'], w=190))
    add(Ent('AI_INSIGHT', 960, C + 10, ['insight_id', 'insight_type', 'insight_text', 'generated_at'], pk=['insight_id'], w=210))
    add(Ent('KEYWORD', 1740, C + 10, ['keyword_id', 'keyword', 'category'], pk=['keyword_id'], w=210))
    add(Ent('CAMPAIGN', 560, D, ['campaign_id', 'name', 'start_date', 'end_date', 'budget', 'objective', 'brief', 'created_at'], pk=['campaign_id'], w=210))

    rel(c, E, 'assigned', 'ROLE', 'USER', (330, 290), '1', 'N', tb=True)
    rel(c, E, 'is_A&R', 'USER', 'A_R_PROFESSIONAL', (560, 290), '1', '1', tb=True)
    rel(c, E, 'is_manager', 'USER', 'MANAGER', (775, 260), '1', '1', tb=True)
    rel(c, E, 'handles', 'MANAGER', 'CREATOR', (960, 270), 'M', 'N', attrs=['assigned_at'], attr_side='right')
    rel(c, E, 'is_creator', 'USER', 'CREATOR', (760, 500), '1', '1', tb=True)
    rel(c, E, 'owns', 'CREATOR', 'SOCIAL_ACCOUNT', (1170, 500), '1', 'N', tb=True)
    rel(c, E, 'has_history', 'SOCIAL_ACCOUNT', 'ACCOUNT_GROWTH_HISTORY', (1370, 255), '1', 'N', tb=True, ident=True)
    rel(c, E, 'posts', 'SOCIAL_ACCOUNT', 'CONTENT', (1558, 500), '1', 'N', tb=True)
    rel(c, E, 'measured_by', 'CONTENT', 'ENGAGEMENT_METRICS', (1740, 280), '1', 'N', tb=True)
    rel(c, E, 'tagged_with', 'CONTENT', 'KEYWORD', (1740, 660), 'M', 'N')
    rel(c, E, 'receives', 'CREATOR', 'AI_INSIGHT', (960, 660), '1', 'N', tb=True)
    rel(c, E, 'works_for', 'BRAND', 'USER', (330, 600), '1', 'N')
    rel(c, E, 'runs', 'BRAND', 'CAMPAIGN', (330, 960), '1', 'N', tb=True)
    rel(c, E, 'participates_in', 'CAMPAIGN', 'CREATOR', (760, 840), 'M', 'N', attrs=['status', 'joined_at', 'fee', 'deliverables'], attr_side='left')
    rel(c, E, 'delivers', 'CAMPAIGN', 'CONTENT', (1370, 1055), 'M', 'N', attrs=['linked_at'], attr_side='below',
        via_b=[(1590, 640), (1590, 1055)])
    for e in E.values():
        e.draw(c)
    legend(c, 1440, 1085)
    c.save('er_core')


def er_intel():
    c = Canvas(1700, 1000)
    E = {}
    def add(e): E[e.name] = e
    add(Ent('USER', 190, 70, ['user_id', 'name', 'email', '…  (see Figure 1)'], pk=['user_id'], w=220, ref=True))
    add(Ent('TRACKED_PROFILE', 830, 40, ['profile_id', 'platform', 'username', 'full_name', 'biography', 'category', 'external_url',
                                          'is_verified', 'is_business', 'is_private', 'followers', 'following', 'posts_count',
                                          'last_scraped_at', 'created_at'], pk=['profile_id'], w=240))
    add(Ent('TRACKED_PROFILE_HISTORY', 1440, 70, ['recorded_at', 'followers', 'following', 'posts_count'], weak=True, partial=['recorded_at'], w=290))
    add(Ent('TRACKED_POST', 1440, 470, ['post_id', 'shortcode', 'post_type', 'caption', 'posted_at', 'likes', 'comments', 'views',
                                        'duration_sec', 'is_pinned', 'is_sponsored', 'updated_at'], pk=['post_id'], w=240))
    add(Ent('CHAT_THREAD', 190, 520, ['thread_id', 'scope', 'subject', 'title', 'created_at', 'updated_at'], pk=['thread_id'], w=220))
    add(Ent('CHAT_MESSAGE', 760, 590, ['message_id', 'role', 'content', 'created_at'], pk=['message_id'], w=220))
    add(Ent('APP_META', 760, 820, ['key', 'value', 'updated_at'], pk=['key'], w=220))

    rel(c, E, 'watches', 'USER', 'TRACKED_PROFILE', (500, 150), 'M', 'N', attrs=['note', 'added_at'], attr_side='below')
    rel(c, E, 'has_snapshot', 'TRACKED_PROFILE', 'TRACKED_PROFILE_HISTORY', (1160, 140), '1', 'N', tb=True, ident=True)
    rel(c, E, 'publishes', 'TRACKED_PROFILE', 'TRACKED_POST', (1160, 470), '1', 'N', tb=True)
    rel(c, E, 'starts', 'USER', 'CHAT_THREAD', (190, 380), '1', 'N', tb=True)
    rel(c, E, 'contains', 'CHAT_THREAD', 'CHAT_MESSAGE', (475, 655), '1', 'N', tb=True)
    for e in E.values():
        e.draw(c)
    c.text(760, 950, 'APP_META is a stand-alone key/value entity (no relationships): it stores system settings such as the demo-data anchor date.', size=12.5, italic=True)
    legend(c, 1240, 830)
    c.save('er_intel')


# ───────────────────────────── Use case diagram ─────────────────────────────
def actor(c, x, y, label, sub=None):
    c.add(f'<circle cx="{x}" cy="{y}" r="13" fill="#fff" stroke="{INK}" stroke-width="2"/>')
    c.line(x, y + 13, x, y + 46, w=2)
    c.line(x - 20, y + 25, x + 20, y + 25, w=2)
    c.line(x, y + 46, x - 16, y + 70, w=2)
    c.line(x, y + 46, x + 16, y + 70, w=2)
    lines = label.split('\n')
    for i, l in enumerate(lines):
        c.text(x, y + 90 + i * 16, l, size=13.5, weight='bold')
    return (x, y + 30)


def system_box(c, x, y, label):
    lines = label.split('\n')
    w = max(len(l) for l in lines) * 8 + 30
    h = 30 + 17 * len(lines)
    c.add(f'<rect x="{x-w/2}" y="{y-h/2}" width="{w}" height="{h}" fill="#F1F7C6" stroke="{INK}" stroke-width="1.8"/>')
    c.text(x, y - h / 2 + 18, '«system»', size=11.5, italic=True)
    for i, l in enumerate(lines):
        c.text(x, y - h / 2 + 36 + i * 17, l, size=13, weight='bold')
    return (x, y, w, h)


def usecase(c, x, y, uid, label, w=270):
    c.add(f'<ellipse cx="{x}" cy="{y}" rx="{w/2}" ry="25" fill="#ffffff" stroke="{INK}" stroke-width="1.8"/>')
    c.text(x, y - 3, uid, size=11, weight='bold', fill='#C2185B')
    c.text(x, y + 12, label, size=12.5)
    return (x, y, w)


def uc_edge(u, tx, ty):
    x, y, w = u
    dx, dy = tx - x, ty - y
    k = 1 / math.sqrt((dx / (w / 2)) ** 2 + (dy / 25) ** 2)
    return x + dx * k, y + dy * k


def arrow_head(c, x1, y1, x2, y2, hollow=False, size=11):
    a = math.atan2(y2 - y1, x2 - x1)
    p1 = (x2 - size * math.cos(a - 0.4), y2 - size * math.sin(a - 0.4))
    p2 = (x2 - size * math.cos(a + 0.4), y2 - size * math.sin(a + 0.4))
    if hollow:
        c.add(f'<polygon points="{x2:.1f},{y2:.1f} {p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}" fill="#fff" stroke="{INK}" stroke-width="1.6"/>')
    else:
        c.add(f'<polyline points="{p1[0]:.1f},{p1[1]:.1f} {x2:.1f},{y2:.1f} {p2[0]:.1f},{p2[1]:.1f}" fill="none" stroke="{INK}" stroke-width="1.6"/>')


def use_case_diagram():
    c = Canvas(1720, 1600)
    BX0, BX1, BY0, BY1 = 330, 1340, 40, 1270
    c.add(f'<rect x="{BX0}" y="{BY0}" width="{BX1-BX0}" height="{BY1-BY0}" rx="14" fill="#FDFCF8" stroke="{INK}" stroke-width="2.2"/>')
    c.text((BX0 + BX1) / 2, 72, 'socAil — Creator Intelligence & Campaign Management', size=17, weight='bold')
    L, R, BOT = 560, 1150, 1170
    U = {}
    def uc(key, x, y, label, w=270):
        U[key] = usecase(c, x, y, key, label, w)
    # left: record handlers, then creators
    uc('UC05', L, 130, 'Manage Social Accounts'); uc('UC06', L, 200, 'Manage Content & Keywords')
    uc('UC07', L, 270, 'Record Engagement Metrics'); uc('UC09', L, 340, 'View Performance & Growth')
    uc('UC04', L, 440, 'Manage Profile & Media Kit'); uc('UC21', L, 520, 'Plan Content (Planner)')
    uc('UC16', L, 600, 'Respond to Campaign Invite')
    # right: talent seekers, brand, admin, every user
    uc('UC12', R, 130, 'Search & Filter Creators'); uc('UC13', R, 200, 'Compare Creators')
    uc('UC14', R, 300, 'Manage Brands & Campaigns'); uc('UC15', R, 370, 'Invite Creators (Fee, Deliverables)', 300)
    uc('UC17', R, 450, 'View Campaign Performance (CPM/CPE)', 300)
    uc('UC02', R, 560, 'Manage Users & Roles'); uc('UC03', R, 630, 'Assign Creators to Managers'); uc('UC22', R, 700, 'View Database Console')
    uc('UC01', R, 820, 'Register / Login'); uc('UC18', R, 890, 'Generate Reports & Export CSV'); uc('UC11', R, 960, 'Manage Watchlist')
    # bottom row: use cases that call external systems
    uc('UC08', 480, BOT, 'Sync Social Media Data', 250); uc('UC10', 740, BOT, 'Audit Instagram / YouTube', 250)
    uc('UC19', 975, BOT, 'Generate AI Insight', 210); uc('UC20', 1215, BOT, 'Chat with AI Strategist', 230)

    A = {}
    A['RH'] = actor(c, 120, 150, 'Record Handler')
    A['Creator'] = actor(c, 70, 470, 'Creator')
    A['Manager'] = actor(c, 210, 470, 'Manager')
    A['TS'] = actor(c, 1530, 110, 'Talent Seeker')
    A['AnR'] = actor(c, 1630, 330, 'A&R / Talent\nScout')
    A['Brand'] = actor(c, 1430, 330, 'Brand /\nMarketing')
    A['Admin'] = actor(c, 1630, 600, 'Administrator')
    A['User'] = actor(c, 1500, 840, 'User\n(all roles)')

    def assoc(ak, uk, right=False):
        ax, ay = A[ak]; ax2 = ax + (-24 if right else 24)
        ex, ey = uc_edge(U[uk], ax2, ay); c.line(ax2, ay, ex, ey, w=1.3)
    for k in ['UC05', 'UC06', 'UC07', 'UC09']: assoc('RH', k)
    for k in ['UC04', 'UC21', 'UC16', 'UC08', 'UC19']: assoc('Creator', k)
    assoc('Manager', 'UC17')
    for k in ['UC12', 'UC13']: assoc('TS', k, True)
    for k in ['UC14', 'UC15', 'UC17']: assoc('Brand', k, True)
    for k in ['UC02', 'UC03', 'UC22']: assoc('Admin', k, True)
    for k in ['UC01', 'UC18', 'UC11', 'UC10', 'UC20']: assoc('User', k, True)

    def poly(pts, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        c.add('<polyline points="' + ' '.join(f'{p[0]:.1f},{p[1]:.1f}' for p in pts) + f'" fill="none" stroke="{INK}" stroke-width="1.4"{d}/>')
    def gen_to(pts):
        poly(pts); arrow_head(c, *pts[-2], *pts[-1], hollow=True, size=14)
    # generalisation (child ──▷ parent)
    gen_to([(70, 425), (106, 278)]); gen_to([(210, 425), (134, 278)])                 # Creator, Manager → Record Handler
    gen_to([(1420, 285), (1515, 238)]); gen_to([(1630, 285), (1545, 238)])           # A&R, Brand → Talent Seeker
    gen_to([(1610, 655), (1525, 812)])                                               # Admin → User
    gen_to([(1530, 230), (1530, 240), (1690, 240), (1690, 760), (1520, 820)]) if False else None
    gen_to([(1560, 140), (1700, 140), (1700, 780), (1528, 808)])                     # Talent Seeker → User
    gen_to([(120, 120), (120, 18), (1560, 18), (1560, 60)]) if False else None
    gen_to([(230, 520), (290, 520), (290, 20), (1530, 20), (1530, 64)])             # Manager → Talent Seeker
    gen_to([(96, 180), (30, 180), (30, 1560), (1470, 1560), (1470, 1200), (1494, 958)])  # Record Handler → User

    def dep(a, b, label, via=None):
        if via:
            x1, y1 = uc_edge(U[a], *via[0]); x2, y2 = uc_edge(U[b], *via[-1])
            pts = [(x1, y1)] + via + [(x2, y2)]
        else:
            x1, y1 = uc_edge(U[a], *U[b][:2]); x2, y2 = uc_edge(U[b], *U[a][:2]); pts = [(x1, y1), (x2, y2)]
        poly(pts, '6 4'); arrow_head(c, *pts[-2], *pts[-1])
        m = len(pts) // 2; mx_, my_ = (pts[m - 1][0] + pts[m][0]) / 2, (pts[m - 1][1] + pts[m][1]) / 2
        c.add(f'<rect x="{mx_-36}" y="{my_-11}" width="72" height="16" fill="#FDFCF8"/>'); c.text(mx_, my_ + 2, label, size=11, italic=True)
    dep('UC13', 'UC12', '«include»')
    dep('UC15', 'UC12', '«include»', via=[(985, 370), (965, 370), (965, 130), (985, 130)])
    dep('UC08', 'UC07', '«include»', via=[(380, 1150), (380, 270), (420, 270)])
    dep('UC11', 'UC10', '«extend»')
    dep('UC19', 'UC09', '«extend»', via=[(990, 1140), (990, 760), (760, 760), (760, 340), (700, 340)])

    S1 = system_box(c, 610, 1370, 'Data Collection\nService (Apify)')
    S2 = system_box(c, 830, 1370, 'YouTube\nData API')
    S3 = system_box(c, 1100, 1370, 'AI Service\n(Gemini / Claude)')
    def sys_link(S, uk):
        x, y, w, h = S; ex, ey = uc_edge(U[uk], x, y - h / 2); c.line(x, y - h / 2, ex, ey, w=1.3)
    sys_link(S1, 'UC08'); sys_link(S1, 'UC10'); sys_link(S2, 'UC10'); sys_link(S3, 'UC19'); sys_link(S3, 'UC20')
    c.text(860, 1460, 'Hollow-headed arrows show actor generalisation. Record Handler = Creator, Manager. Talent Seeker = Manager, A&R / Talent Scout, Brand.', size=13, italic=True)
    c.text(860, 1482, 'Every specialised actor is also a User. Outside the boundary: publishing to social media, private messaging, paid ads, controlling a user\'s account.', size=13, italic=True)
    c.save('use_case')


# ───────────────────────────── System flow ─────────────────────────────
def flow():
    c = Canvas(1500, 1080)
    def box(x, y, w, h, label, fill='#ffffff', shape='rect', bold=True):
        if shape == 'rect':
            c.add(f'<rect x="{x-w/2}" y="{y-h/2}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{INK}" stroke-width="2"/>')
        elif shape == 'pill':
            c.add(f'<rect x="{x-w/2}" y="{y-h/2}" width="{w}" height="{h}" rx="{h/2}" fill="{fill}" stroke="{INK}" stroke-width="2"/>')
        elif shape == 'db':
            e = 14
            c.add(f'<path d="M{x-w/2},{y-h/2+e} v{h-2*e} a{w/2},{e} 0 0 0 {w},0 v{-(h-2*e)}" fill="{fill}" stroke="{INK}" stroke-width="2"/>')
            c.add(f'<ellipse cx="{x}" cy="{y-h/2+e}" rx="{w/2}" ry="{e}" fill="{fill}" stroke="{INK}" stroke-width="2"/>')
        elif shape == 'diamond':
            c.add(f'<polygon points="{x},{y-h/2} {x+w/2},{y} {x},{y+h/2} {x-w/2},{y}" fill="{fill}" stroke="{INK}" stroke-width="2"/>')
        lines = label.split('\n')
        for i, l in enumerate(lines):
            c.text(x, y + 5 - (len(lines) - 1) * 9 + i * 18 + (6 if shape == 'db' else 0), l, size=14 if i == 0 else 12.5, weight='bold' if (i == 0 and bold) else 'normal')
    def arr(x1, y1, x2, y2, label=None, dash=None):
        c.line(x1, y1, x2, y2, w=1.8, dash=dash)
        arrow_head(c, x1, y1, x2, y2, size=12)
        if label:
            c.add(f'<rect x="{(x1+x2)/2-len(label)*3.4-6}" y="{(y1+y2)/2-11}" width="{len(label)*6.8+12}" height="17" fill="#fff"/>')
            c.text((x1 + x2) / 2, (y1 + y2) / 2 + 3, label, size=11.5, italic=True)

    X = 560
    box(X, 50, 220, 50, 'User', '#F1F7C6', 'pill')
    arr(X, 75, X, 115)
    box(X, 145, 300, 58, 'Login / Sign up\nbcrypt check → JWT in httpOnly cookie')
    arr(X, 174, X, 214)
    box(X, 254, 300, 76, 'Role check', '#FFE3EA', 'diamond')
    arr(X, 292, X, 332)
    box(X, 365, 360, 62, 'Role dashboard\nCreator · Manager · A&R · Brand · Admin')
    arr(X, 396, X, 436)
    box(X, 470, 420, 66, 'Select module\nAnalyze · Watchlist · Strategist · Campaigns · Reports …')
    arr(X, 503, X, 543)
    box(X, 578, 380, 66, 'Next.js route handler (/api/*)\nvalidates input (zod) and the role')
    arr(X, 611, X, 671, 'SQL (parameterised)')
    box(X, 720, 330, 96, 'PostgreSQL (Supabase)\n24 tables · 9 views · 4 triggers', '#F1F7C6', 'db')
    arr(X - 60, 768, X - 60, 838, 'result rows')
    box(X, 875, 380, 66, 'Compute & aggregate\nscores, CPM / CPE, growth, rankings')
    arr(X, 908, X, 958)
    box(X, 990, 330, 56, 'Display result\ncharts, tables, SQL drawer, CSV')

    # external side branch
    RX = 1130
    box(RX, 470, 330, 66, 'Data collection\nApify actors · YouTube Data API', '#ffffff')
    box(RX, 600, 330, 66, 'Validate & upsert\ntracked_profiles · tracked_posts')
    box(RX, 875, 330, 66, 'AI layer\nGemini / Claude (Strategist, insights)')
    arr(X + 210, 470, RX - 165, 470, 'audit / sync')
    arr(RX, 503, RX, 567)
    arr(RX - 165, 610, X + 168, 700, 'INSERT … ON CONFLICT')
    arr(X + 190, 875, RX - 165, 875, 'figures from SQL')
    arr(RX, 908, RX, 960)
    c.line(RX, 960, X + 165, 990, w=1.8)
    arrow_head(c, RX, 960, X + 165, 990, size=12)
    c.text(RX - 40, 985, 'answer saved to chat_messages', size=11.5, italic=True)
    # trigger note
    box(160, 720, 250, 96, 'Triggers\nfollower snapshot · campaign\njoin guard · deliverable guard', '#ffffff')
    arr(X - 165, 720, 285, 720, dash='5 4')
    c.save('flow')


if __name__ == '__main__':
    er_core(); er_intel(); use_case_diagram(); flow()
    print('svg written to', OUT)
