"""Within each clip: does the live brightness (frame by frame) follow Praat's F2 at the same moments?
Input: JSON from `node scripts/measure_clips.mjs --dump frames.json`.  Run: uv run scripts/within_speaker_f2.py frames.json
A positive correlation inside one speaker is what the live map needs (dark vs bright for the same person)."""
import json, statistics, sys
from pathlib import Path
import parselmouth
root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
from vc_analysis.pitch import wav_for
rows = json.loads(Path(sys.argv[1]).read_text())
corrs, slopes, all_raw, all_f2, cen_x, cen_y = [], [], [], [], [], []
for r in rows:
    with wav_for(str(root / "dashboard-react" / "public" / r["audio"])) as wav:
        formant = parselmouth.Sound(str(wav)).to_formant_burg(max_number_of_formants=5, maximum_formant=5500 if r["g"] == "f" else 5000)
    xs, ys = [], []
    for f in r["frames"]:
        f2 = formant.get_value_at_time(2, f["t"])
        if f2 == f2 and 500 < f2 < 3500:  # drop NaN (undefined) and tracker junk
            xs.append(f["raw"]); ys.append(f2)
    if len(xs) < 15:
        print(f'{r["label"]:24} too few frames ({len(xs)})'); continue
    c = statistics.correlation(xs, ys)
    slope = statistics.linear_regression(xs, ys).slope
    corrs.append(c); slopes.append(slope); all_raw += xs; all_f2 += ys
    mx, my = statistics.mean(xs), statistics.mean(ys); cen_x += [x - mx for x in xs]; cen_y += [y - my for y in ys]
    print(f'{r["label"]:24} n={len(xs):3}  r={c:+.2f}  Hz per raw unit={slope:6.1f}')
print(f"\nspeakers {len(corrs)}  median r={statistics.median(corrs):+.2f}  r>0 in {sum(c>0 for c in corrs)}/{len(corrs)}  median slope={statistics.median(slopes):.1f} Hz/unit")

# pooled defaults for the app: where real voices sit on the raw scale, and a line raw -> F2
qs = statistics.quantiles(all_raw, n=20)  # 5% steps
slope_w = statistics.linear_regression(cen_x, cen_y).slope  # within-speaker slope, speaker offsets removed
b = statistics.mean(all_f2) - slope_w * statistics.mean(all_raw)
res = [y - (slope_w * x + b) for x, y in zip(all_raw, all_f2)]
print(f"all frames: raw p5={qs[0]:.1f}  p50={statistics.median(all_raw):.1f}  p95={qs[-1]:.1f}")
print(f"pooled within-speaker line: F2 = {slope_w:.1f} * raw + {b:.0f}   residual sd = {statistics.pstdev(res):.0f} Hz")
