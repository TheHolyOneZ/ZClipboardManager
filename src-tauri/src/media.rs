use base64::{engine::general_purpose::STANDARD as B64, Engine};
use image::{
    codecs::png::PngEncoder, imageops, ExtendedColorType, ImageBuffer, ImageEncoder, Rgba,
};
use sha2::{Digest, Sha256};

pub const PREVIEW_CHARS: usize = 300;
pub const PREVIEW_LINES: usize = 8;
pub const THUMB_W: u32 = 120;
pub const THUMB_H: u32 = 80;

pub fn make_preview(text: &str) -> String {
    let lines: Vec<&str> = text
        .lines()
        .skip_while(|l| l.trim().is_empty())
        .map(str::trim_end)
        .collect();
    let mut kept: Vec<&str> = lines.iter().copied().take(PREVIEW_LINES).collect();
    while kept.last().is_some_and(|l| l.is_empty()) {
        kept.pop();
    }
    let more_lines = lines.iter().skip(PREVIEW_LINES).any(|l| !l.is_empty());
    let joined = kept.join("\n");
    let cut = joined.chars().count() > PREVIEW_CHARS;
    let mut out: String = joined.chars().take(PREVIEW_CHARS).collect();
    if cut || more_lines {
        out.truncate(out.trim_end().len());
        out.push('…');
    }
    out
}

pub fn detect_type(text: &str) -> &'static str {
    let text = text.trim();
    if text.starts_with("http://") || text.starts_with("https://") || text.starts_with("ftp://") {
        return "url";
    }
    if text.contains('<') && (text.contains("</") || text.contains("/>")) {
        return "html";
    }
    let mut score = 0u32;
    if text.contains("fn ") || text.contains("def ") || text.contains("function ") {
        score += 2;
    }
    if text.contains("class ") || text.contains("import ") || text.contains("use ") {
        score += 1;
    }
    if text.contains('{') && text.contains('}') {
        score += 2;
    }
    if text.contains("=>") || text.contains("->") {
        score += 1;
    }
    if text.lines().count() > 3 && text.contains(';') {
        score += 1;
    }
    if score >= 3 {
        "code"
    } else {
        "text"
    }
}

pub fn hash_text(text: &str) -> String {
    hex::encode(Sha256::digest(text.as_bytes()))
}

pub fn hash_image(width: usize, height: usize, bytes: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(b"image:");
    h.update((width as u64).to_le_bytes());
    h.update((height as u64).to_le_bytes());
    h.update(bytes);
    hex::encode(h.finalize())
}

pub fn encode_png(width: u32, height: u32, rgba: &[u8]) -> Result<Vec<u8>, String> {
    let mut buf = Vec::new();
    PngEncoder::new(&mut buf)
        .write_image(rgba, width, height, ExtendedColorType::Rgba8)
        .map_err(|e| e.to_string())?;
    Ok(buf)
}

pub fn thumb_size(width: u32, height: u32) -> (u32, u32) {
    if width == 0 || height == 0 {
        return (1, 1);
    }
    let scale = f64::min(
        1.0,
        f64::min(
            THUMB_W as f64 / width as f64,
            THUMB_H as f64 / height as f64,
        ),
    );
    let w = ((width as f64 * scale).round() as u32).max(1);
    let h = ((height as f64 * scale).round() as u32).max(1);
    (w, h)
}

pub fn thumbnail_b64(width: u32, height: u32, rgba: &[u8]) -> Option<String> {
    let view: ImageBuffer<Rgba<u8>, &[u8]> = ImageBuffer::from_raw(width, height, rgba)?;
    let (tw, th) = thumb_size(width, height);
    let small = imageops::thumbnail(&view, tw, th);
    let png = encode_png(tw, th, small.as_raw()).ok()?;
    Some(B64.encode(png))
}

pub fn thumbnail_from_png_b64(content: &str) -> Option<(String, u32, u32)> {
    let png = B64.decode(content).ok()?;
    let img = image::load_from_memory(&png).ok()?.to_rgba8();
    let (w, h) = img.dimensions();
    let thumb = thumbnail_b64(w, h, img.as_raw())?;
    Some((thumb, w, h))
}

pub fn decode_png_b64(content: &str) -> Result<(u32, u32, Vec<u8>), String> {
    let png = B64.decode(content).map_err(|e| e.to_string())?;
    let img = image::load_from_memory(&png)
        .map_err(|e| e.to_string())?
        .to_rgba8();
    let (w, h) = img.dimensions();
    Ok((w, h, img.into_raw()))
}

pub fn png_b64(width: u32, height: u32, rgba: &[u8]) -> Result<String, String> {
    encode_png(width, height, rgba).map(|png| B64.encode(png))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preview_of_300_umlauts_does_not_panic() {
        let text = "ü".repeat(300);
        let preview = make_preview(&text);
        assert_eq!(preview.chars().count(), 300);
        assert!(preview.chars().all(|c| c == 'ü'));
    }

    #[test]
    fn preview_of_300_cjk_chars_does_not_panic() {
        let text = "日".repeat(300);
        let preview = make_preview(&text);
        assert_eq!(preview, text);
    }

    #[test]
    fn long_multibyte_text_is_cut_on_a_char_boundary() {
        for unit in ["ü", "日", "🙂", "e\u{301}", "aü"] {
            let text = unit.repeat(400);
            let preview = make_preview(&text);
            assert!(preview.ends_with('…'), "{unit}");
            assert_eq!(preview.chars().count(), PREVIEW_CHARS + 1, "{unit}");
        }
    }

    #[test]
    fn preview_keeps_line_breaks_and_indentation() {
        let code = "\n\nfn main() {\n    let x = 1;\n\tprintln!(\"{x}\");\n}\n\n";
        assert_eq!(
            make_preview(code),
            "fn main() {\n    let x = 1;\n\tprintln!(\"{x}\");\n}"
        );
    }

    #[test]
    fn preview_stops_after_the_line_limit() {
        let text = (1..=20)
            .map(|n| format!("line {n}"))
            .collect::<Vec<_>>()
            .join("\n");
        let preview = make_preview(&text);
        assert_eq!(preview.lines().count(), PREVIEW_LINES);
        assert!(preview.ends_with("line 8…"));
    }

    #[test]
    fn short_text_is_kept_as_is() {
        assert_eq!(make_preview("  hello world  "), "  hello world");
    }

    #[test]
    fn image_hash_covers_every_byte() {
        let a = vec![7u8; 1920 * 1080 * 4];
        let mut b = a.clone();
        let last = b.len() - 1;
        b[last] = 8;
        assert_ne!(hash_image(1920, 1080, &a), hash_image(1920, 1080, &b));
    }

    #[test]
    fn image_hash_includes_dimensions() {
        let bytes = vec![1u8; 200 * 100 * 4];
        assert_ne!(hash_image(200, 100, &bytes), hash_image(100, 200, &bytes));
    }

    #[test]
    fn image_and_text_hashes_differ_for_same_bytes() {
        assert_ne!(hash_text("abcd"), hash_image(1, 1, b"abcd"));
    }

    #[test]
    fn thumb_size_keeps_aspect_and_never_upscales() {
        assert_eq!(thumb_size(1920, 1080), (120, 68));
        assert_eq!(thumb_size(1080, 1920), (45, 80));
        assert_eq!(thumb_size(40, 20), (40, 20));
        assert_eq!(thumb_size(0, 10), (1, 1));
    }

    #[test]
    fn png_round_trip_and_thumbnail() {
        let (w, h) = (300u32, 200u32);
        let rgba: Vec<u8> = (0..w * h)
            .flat_map(|i| [(i % 255) as u8, 10, 200, 255])
            .collect();
        let b64 = png_b64(w, h, &rgba).unwrap();
        let (dw, dh, back) = decode_png_b64(&b64).unwrap();
        assert_eq!((dw, dh), (w, h));
        assert_eq!(back, rgba);
        let (thumb, tw, th) = thumbnail_from_png_b64(&b64).unwrap();
        assert_eq!((tw, th), (w, h));
        let (sw, sh, _) = decode_png_b64(&thumb).unwrap();
        assert_eq!((sw, sh), (120, 80));
    }

    #[test]
    fn detects_types() {
        assert_eq!(detect_type("https://example.com/a"), "url");
        assert_eq!(detect_type("<p>hi</p>"), "html");
        assert_eq!(detect_type("fn main() { println!(\"x\"); }"), "code");
        assert_eq!(detect_type("Meeting moved to Thursday"), "text");
    }
}
