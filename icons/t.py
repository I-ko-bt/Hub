from PIL import Image, ImageSequence
import os

src_path = "macro-automatic.gif"  # Đường dẫn tới file GIF của bạn
out_dir = "./"
resize_to = None              # None = giữ nguyên kích thước gốc; hoặc đặt (w, h) nếu muốn ép kích thước

os.makedirs(out_dir, exist_ok=True)
img = Image.open(src_path)

# Kích thước gốc của GIF (width, height)
orig_size = img.size

# Đọc toàn bộ frame trong GIF và chuyển sang RGBA
frames = [frame.copy().convert("RGBA") for frame in ImageSequence.Iterator(img)]
total = len(frames)

target_size = resize_to if resize_to is not None else orig_size

for i, frame in enumerate(frames):
    if frame.size != target_size:
        frame = frame.resize(target_size, Image.Resampling.NEAREST)

    frame.save(os.path.join(out_dir, f"macro-automatic-{i}.png"), "PNG")

print(f"GIF gốc có {total} frame, kích thước {orig_size}. Đã xuất {total} frame ({target_size}).")
