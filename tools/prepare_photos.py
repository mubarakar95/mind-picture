"""The test photos as one sheet, for this Mac only: their public-use terms are not checked, so git ignores app/private."""
import sys, zipfile
sys.path.insert(0, "research"); from PIL import Image; from safe import npy
m = npy("data/pictures/image_metadata.npy"); z = zipfile.ZipFile("data/pictures/test_images.zip"); s = Image.new("RGB", (20 * 128, 10 * 128))
for i, (c, f) in enumerate(zip(m["test_img_concepts"], m["test_img_files"])): s.paste(Image.open(z.open(f"test_images/{c}/{f}")).convert("RGB").resize((128, 128), Image.LANCZOS), (i % 20 * 128, i // 20 * 128))
s.save("app/private/photos.jpg", quality=82)
