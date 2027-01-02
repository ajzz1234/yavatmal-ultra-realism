"""The town's own skyline as cars see it: eight square views of 45 degrees from the middle of the maidan (pictures <in>/pano_a0-7.png, and pano_b0-7.png with a magenta sky)
become one strip all the way round, transparent where the sky is. It is what shines in lacquer and glass (aaa/cars.js).   python skyline.py <in> <aaa/assets>"""
import sys, numpy as np; from PIL import Image
I, OUT = sys.argv[1:3]; A, B = [[np.asarray(Image.open(f'{I}/pano_{m}{k}.png').convert('RGB'), float) / 255 for k in range(8)] for m in 'ab']
W, H = 1024, 128; lo, hi = np.radians(-2), np.radians(16); az = (np.arange(W) + .5) / W * 2 * np.pi; el = hi + (lo - hi) * (np.arange(H) + .5) / H; AZ, EL = np.meshgrid(az, el); n = A[0].shape[0]; t = np.tan(np.radians(22.5)); p0 = np.radians(12); D = np.stack([np.sin(AZ) * np.cos(EL), np.sin(EL), np.cos(AZ) * np.cos(EL)], -1)
acc = np.zeros((H, W)); ca, cb = np.zeros((H, W, 3)), np.zeros((H, W, 3))
for k in range(8):
    a = k * np.pi / 4; f = np.array([np.sin(a) * np.cos(p0), np.sin(p0), np.cos(a) * np.cos(p0)]); r = np.array([-np.cos(a), 0, np.sin(a)]); u = np.cross(r, f); z = D @ f; x = (D @ r) / z / t; y = (D @ u) / z / t; w = np.where((z > 0) & (abs(x) < 1.03) & (abs(y) < 1.02), np.clip(1.06 - abs(x), .001, .12), 0)
    X = np.clip((x + 1) / 2 * n, 0, n - 1).astype(int); Y = np.clip((1 - y) / 2 * n, 0, n - 1).astype(int); ca += A[k][Y, X] * w[..., None]; cb += B[k][Y, X] * w[..., None]; acc += w
ca /= np.maximum(acc, 1e-6)[..., None]; cb /= np.maximum(acc, 1e-6)[..., None]; key = np.clip(np.minimum(cb[..., 0], cb[..., 2]) - cb[..., 1], 0, 1); cov = 1 - np.clip(key / .38, 0, 1); cov[EL < .001] = 1
i0, i1 = 138, 168; ca[:, i0:i1] = ca[:, i1 + 4:i1 + 4 + i1 - i0][:, ::-1]; cov[:, i0:i1] = cov[:, i1 + 4:i1 + 4 + i1 - i0][:, ::-1]      # (not the beam over the armoury)
ca = np.where(cov[..., None] > .02, ca, ca[(cov > .5)].mean(0)); im = Image.fromarray((np.clip(np.concatenate([ca, cov[..., None]], -1), 0, 1) * 255).round().astype(np.uint8)); im.save(f'{OUT}/tex/skyline.webp', quality=100, method=6, exact=True, alpha_quality=100)      # (not lossless: core.js takes the alpha out of the file where a browser changes pictures, and can do that with this kind only); im.save(f'{I}/pano.png'); print(acc.min(), cov.mean())
