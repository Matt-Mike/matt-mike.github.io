#!/usr/bin/env python3
"""Copy the public numbers from the Social Media Tracker into data/site.json.

Usage:  python3 scripts/update-from-tracker.py <tracker.xlsx> [--dry-run] [--live=<id>=<count> ...]

<tracker.xlsx> is an .xlsx export of the "Social Media Tracker" Google Sheet.
The script changes only these fields, and only when the sheet has a usable value:

  socials[].count              Totals tab (LinkedIn, YouTube, Newsletter, Instagram)
  reach.youtubeViews           Totals tab, "YouTube / Channel views"
  reach.linkedinImpressionsYear, reach.linkedinYear
                               sum of Impressions on the LinkedIn tab(s) for the year
  work[].impressions           that post's Impressions, when the sheet's is higher
  cases[].count                that video's Views, when the sheet's is higher
  newsletter.posts             the three newest rows of the Substack Articles tab
  youtube.videos               a long-form video on the YouTube tab that is newer than
                               every video listed on the site is added to the front
                               (the GitHub job normally does this; this is the backup)
  updated, reach.asOf          today's date in Phoenix, when anything above changed

A value that is missing, zero or implausible is skipped with a warning and the
site keeps what it had. A count is never lowered by a sheet value that is older
than the site's last update. Nothing else in the file is touched.

--live=<id>=<count> passes a follower count read from the platform just now
(ids: linkedin, youtube, substack, instagram), for an update between the weekly
tracker runs. It is used when it is higher than the sheet's number.
"""
import json
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

try:
    import openpyxl
except ImportError:
    sys.exit("openpyxl is missing. Run: pip install openpyxl --break-system-packages")

SITE = Path(__file__).resolve().parent.parent / "data" / "site.json"
PHOENIX = timezone(timedelta(hours=-7))
NEW_YEAR_FLOOR = 1_000_000   # keep showing last year's impressions until this year's pass this
STALE_DAYS = 10

changes, warnings = [], []


def num(v):
    """A positive number from a cell, or None."""
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, (int, float)):
        return v if v > 0 else None
    s = re.sub(r"[^0-9.]", "", str(v))
    try:
        n = float(s)
    except ValueError:
        return None
    return n if n > 0 else None


def as_date(v):
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    if isinstance(v, str):
        s = v.strip()
        for fmt in ("%m/%d/%Y", "%Y-%m-%d", "%a %b %d, %Y", "%b %d, %Y"):
            try:
                return datetime.strptime(s, fmt).date()
            except ValueError:
                pass
    return None


def link_of(formula):
    """URL from a =HYPERLINK("url","text") cell, else None."""
    if isinstance(formula, str):
        m = re.match(r'\s*=HYPERLINK\(\s*"([^"]+)"', formula, re.I)
        if m:
            return m.group(1)
    return None


def header_index(ws, name):
    for i, c in enumerate(next(ws.iter_rows(min_row=1, max_row=1)), start=0):
        if isinstance(c.value, str) and c.value.strip().lower() == name.lower():
            return i
    return None


def set_value(obj, key, new, label):
    old = obj.get(key)
    if old != new:
        obj[key] = new
        changes.append(f"{label}: {old} -> {new}")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry = "--dry-run" in sys.argv
    live = {}
    for a in sys.argv[1:]:
        m = re.fullmatch(r"--live=(linkedin|youtube|substack|instagram)=(\d+)", a)
        if m:
            live[m.group(1)] = int(m.group(2))
        elif a.startswith("--") and a != "--dry-run":
            sys.exit(f"Unrecognised option {a}\n{__doc__}")
    if len(args) != 1:
        sys.exit(__doc__)
    wb_f = openpyxl.load_workbook(args[0])                  # formulas, for links
    wb_v = openpyxl.load_workbook(args[0], data_only=True)  # values
    site = json.loads(SITE.read_text(encoding="utf-8"))
    before = json.dumps(site, sort_keys=True)
    today = datetime.now(PHOENIX).date()
    site_updated = as_date(site.get("updated"))

    # ---- Totals tab -> follower counts and channel views
    totals = {}
    if "Totals" in wb_v.sheetnames:
        for row in wb_v["Totals"].iter_rows(min_row=2, values_only=True):
            if row and row[0] and row[1]:
                totals[(str(row[0]).strip().lower(), str(row[1]).strip().lower())] = (num(row[2]), as_date(row[3]) if len(row) > 3 else None)
    else:
        warnings.append("No Totals tab in the tracker: follower counts left as they are.")

    def total(platform, metric):
        """(number, as-of date) from the Totals tab, or (None, None)."""
        value, when = totals.get((platform, metric), (None, None))
        if value is None:
            warnings.append(f"Totals tab has no number for {platform} / {metric}: left as it is.")
            return None, None
        if when and (today - when).days > STALE_DAYS:
            warnings.append(f"{platform} / {metric} was last filled on {when.isoformat()} (more than {STALE_DAYS} days ago).")
        return int(round(value)), when

    for sid, key in (("linkedin", ("linkedin", "followers")), ("youtube", ("youtube", "subscribers")),
                     ("substack", ("newsletter", "subscribers")), ("instagram", ("instagram", "followers"))):
        entry = next((s for s in site.get("socials", []) if s.get("id") == sid), None)
        new, when = total(*key)
        if sid in live and (new is None or live[sid] > new):
            new, when = live[sid], today   # a reading taken just now beats an older sheet value
        if entry is None or new is None:
            continue
        old = entry.get("count") or 0
        if old and new < old * 0.8:
            warnings.append(f"{sid} count {new} is far below the site's {old}: skipped, check the Totals tab.")
            continue
        if new < old and (when is None or (site_updated and when < site_updated)):
            warnings.append(f"{sid}: the sheet's {new} (as of {when}) is older than the site's {old} (updated {site_updated}): kept the site's.")
            continue
        set_value(entry, "count", new, f"{sid} count")

    reach = site.setdefault("reach", {})
    views, _ = total("youtube", "channel views")
    if views is not None:
        if views < (reach.get("youtubeViews") or 0):
            warnings.append(f"YouTube channel views {views} is below the site's {reach.get('youtubeViews')}: skipped.")
        else:
            set_value(reach, "youtubeViews", views, "YouTube views")

    # ---- LinkedIn tab(s) -> impressions for the year and per-post impressions
    by_year, post_impr = {}, {}
    for name in wb_v.sheetnames:
        if not re.fullmatch(r"LinkedIn( \d{4})?", name):
            continue
        ws_v, ws_f = wb_v[name], wb_f[name]
        ci, cd, cl = header_index(ws_v, "Impressions"), header_index(ws_v, "Date"), header_index(ws_v, "Hook + Link to Post")
        if None in (ci, cd, cl):
            warnings.append(f"Tab {name}: expected columns not found, skipped.")
            continue
        for rv, rf in zip(ws_v.iter_rows(min_row=2, values_only=True), ws_f.iter_rows(min_row=2, values_only=True)):
            imp, d = num(rv[ci]), as_date(rv[cd])
            if imp is None:
                continue
            if d:
                by_year[d.year] = by_year.get(d.year, 0) + imp
            m = re.search(r"activity:(\d+)", link_of(rf[cl]) or "")
            if m:
                post_impr[m.group(1)] = max(post_impr.get(m.group(1), 0), int(round(imp)))
    this_year, last_year = by_year.get(today.year, 0), by_year.get(today.year - 1, 0)
    if this_year >= NEW_YEAR_FLOOR or (this_year and not last_year):
        year, value = today.year, this_year
    elif last_year:
        year, value = today.year - 1, last_year
    else:
        year = value = None
        warnings.append("No LinkedIn impressions found in the tracker: left as they are.")
    if value:
        value = int(round(value))
        if reach.get("linkedinYear") == year and value < (reach.get("linkedinImpressionsYear") or 0):
            warnings.append(f"LinkedIn {year} impressions {value} is below the site's {reach.get('linkedinImpressionsYear')}: skipped.")
        else:
            set_value(reach, "linkedinImpressionsYear", value, f"LinkedIn impressions {year}")
            set_value(reach, "linkedinYear", year, "LinkedIn impressions year")
    for w in site.get("work", []):
        m = re.search(r"activity[:\-](\d+)", w.get("url", ""))
        if m and post_impr.get(m.group(1), 0) > (w.get("impressions") or 0):
            set_value(w, "impressions", post_impr[m.group(1)], f"LinkedIn post \"{w.get('type', m.group(1))}\" impressions")

    # ---- YouTube tab -> views for the featured partnership videos, and any video the site is missing
    video_views, sheet_videos = {}, []
    if "YouTube" in wb_v.sheetnames:
        ws_v, ws_f = wb_v["YouTube"], wb_f["YouTube"]
        cv, cl, cp = header_index(ws_v, "Views"), header_index(ws_v, "Title + Link to Video"), header_index(ws_v, "Publish date")
        if None in (cv, cl):
            warnings.append("YouTube tab: expected columns not found, skipped.")
        else:
            for rv, rf in zip(ws_v.iter_rows(min_row=2, values_only=True), ws_f.iter_rows(min_row=2, values_only=True)):
                m = re.search(r"(?:youtu\.be/|v=)([\w-]{11})", link_of(rf[cl]) or "")
                if m and num(rv[cv]):
                    video_views[m.group(1)] = int(round(num(rv[cv])))
                d = as_date(rv[cp]) if cp is not None else None
                if m and d and d <= today and isinstance(rv[cl], str) and rv[cl].strip():
                    sheet_videos.append({"id": m.group(1), "title": rv[cl].strip(), "published": d.isoformat()})
    for c in site.get("cases", []):
        m = re.search(r"(?:youtu\.be/|v=)([\w-]{11})", c.get("url", ""))
        if m and video_views.get(m.group(1), 0) > (c.get("count") or 0):
            set_value(c, "count", video_views[m.group(1)], f"{c.get('brand', m.group(1))} video views")

    # Videos already listed keep their entries as they are; only newer ones are added, so this
    # never undoes what the GitHub job wrote from YouTube's feed.
    listed = site.get("youtube", {}).get("videos")
    if isinstance(listed, list) and listed and sheet_videos:
        newest = max(v.get("published", "") for v in listed)
        have = {v.get("id") for v in listed}
        missing = sorted((v for v in sheet_videos if v["id"] not in have and v["published"] > newest), key=lambda v: v["published"], reverse=True)
        if missing:
            site["youtube"]["videos"] = (missing + listed)[:len(listed)]
            changes.append(f"Latest video: added \"{missing[0]['title']}\" ({missing[0]['published']})")

    # ---- Substack Articles tab -> latest newsletter issues
    if "Substack Articles" in wb_v.sheetnames:
        ws_v, ws_f = wb_v["Substack Articles"], wb_f["Substack Articles"]
        cd, cl = header_index(ws_v, "Publish date"), header_index(ws_v, "Title + Link to Article")
        rows = []
        if None not in (cd, cl):
            for rv, rf in zip(ws_v.iter_rows(min_row=2, values_only=True), ws_f.iter_rows(min_row=2, values_only=True)):
                d, url, title = as_date(rv[cd]), link_of(rf[cl]), rv[cl]
                if d and d <= today and url and url.startswith("https://") and isinstance(title, str) and title.strip():
                    rows.append((d, title.strip(), url))
        rows.sort(key=lambda r: r[0], reverse=True)
        news = site.setdefault("newsletter", {})
        old_posts = news.get("posts", [])
        subs = {p.get("url"): p.get("sub", "") for p in old_posts}
        new_posts = [{"title": t, "sub": subs.get(u, ""), "url": u, "date": d.isoformat()} for d, t, u in rows[:3]]
        if not new_posts:
            warnings.append("No newsletter issues read from the tracker: left as they are.")
        elif [(p.get("title"), p.get("url"), p.get("date")) for p in old_posts] != [(p["title"], p["url"], p["date"]) for p in new_posts]:
            news["posts"] = new_posts
            changes.append(f"Newsletter issues: newest is now \"{new_posts[0]['title']}\" ({new_posts[0]['date']})")

    # ---- finish
    changed = json.dumps(site, sort_keys=True) != before
    if changed:
        site["updated"] = today.isoformat()
        reach["asOf"] = today.isoformat()
    for line in changes:
        print("  " + line)
    for line in warnings:
        print("  WARNING: " + line)
    if changed and not dry:
        SITE.write_text(json.dumps(site, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("CHANGED" if changed else "NO CHANGE")


if __name__ == "__main__":
    main()
