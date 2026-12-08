/* فاضل - صور الإعلانات في Supabase Storage
   الصورة بقت بتترفع على bucket اسمه listing-photos، والإعلان بيخزن لينكها بس
   (2-3 كيلوبايت) بدل ما الصورة كلها تتحفظ جوه الجدول (100-150 كيلوبايت).

   الصور القديمة اللي لسه محفوظة جوه الجدول كـ data URL بتشتغل زي ما هي،
   فمفيش داعي نغيّر أي إعلان قديم عشان يفضل شغال.

   كل صورة بتتحفظ في فولدر اسمه رقم المستخدم: <user_id>/<اسم-الصورة>.jpg
   والسياسات اللي على الـ bucket (في SQL Editor) هي اللي بتمنع أي حد يرفع
   أو يمسح في فولدر حد تاني - الواجهة بتخفي الأزرار بس، الحماية في السيرفر. */

const LISTING_BUCKET = "listing-photos";

// نفس الحدود اللي متظبطة على الـ bucket نفسه (لو اتغيرت هناك، تتغير هنا كمان)
const IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 ميجابايت
const IMAGE_MAX_SIDE = 1200;             // أطول ضلع في الصورة بعد التصغير
const IMAGE_QUALITY = 0.82;              // جودة الـ JPEG

// مستطيل فاضي بيظهر مكان الصورة لو اللينك اتكسر
const PLACEHOLDER_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='900' height='675'%3E" +
  "%3Crect width='900' height='675' fill='%23f1ede7'/%3E%3C/svg%3E";

/* ===== الصور ===== */

// هل اللينك ده صورة مرفوعة على Storage؟ (مش data URL ولا لينك من النت)
function isStorageImage(src) {
  if (typeof src !== "string") return false;
  return src.indexOf(storagePrefix()) === 0;
}

// بداية أي لينك صورة على الـ bucket
function storagePrefix() {
  return SUPABASE_URL + "/storage/v1/object/public/" + LISTING_BUCKET + "/";
}

// اللينك اللي بيتحط في <img>: الصورة لو موجودة، وإلا المستطيل الفاضي
function imageSrc(src) {
  const value = typeof src === "string" ? src.trim() : "";
  return value === "" ? PLACEHOLDER_IMAGE : value;
}

// لو صورة اتكسر لينكها، بنحط مكانها المستطيل الفاضي بدل أيقونة الصورة المكسورة
function wireImageFallbacks(root) {
  const images = (root || document).querySelectorAll(".card-img, .ad-img");

  images.forEach(function (image) {
    image.addEventListener("error", function () {
      image.src = PLACEHOLDER_IMAGE;
    }, { once: true });
  });
}

// بنحوّل data URL لـ Blob (الحاجة اللي بتترفع فعلاً على السيرفر)
function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(",");
  const mime = parts[0].match(/:(.*?);/)[1];
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new Blob([bytes], { type: mime });
}

// بنقرا الصورة من جهاز المستخدم ونصغرها قبل الرفع
// بنرجع dataUrl (للمعاينة على الشاشة) و blob (اللي بيترفع)
function readAndResizeImage(file, maxSide) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();

    reader.onerror = function () { reject(new Error("read-failed")); };

    reader.onload = function () {
      const image = new Image();

      image.onerror = function () { reject(new Error("decode-failed")); };

      image.onload = function () {
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");

        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL("image/jpeg", IMAGE_QUALITY);
        resolve({ dataUrl: dataUrl, blob: dataUrlToBlob(dataUrl) });
      };

      image.src = reader.result;
    };

    reader.readAsDataURL(file);
  });
}

// الصورة جاهزة للرفع: متصغرة، JPEG، وجوه الحد
async function prepareListingImage(file) {
  const prepared = await readAndResizeImage(file, IMAGE_MAX_SIDE);

  if (prepared.blob.size > IMAGE_MAX_BYTES) throw new Error("too-large");

  return prepared;
}

// بنرفع الصورة، ونرجع { url, path } لو نجحنا أو { error } لو فشلنا
async function uploadListingImage(prepared, userId) {
  const path = userId + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";

  const { error } = await db.storage.from(LISTING_BUCKET).upload(path, prepared.blob, {
    contentType: "image/jpeg",
    cacheControl: "3600", // ساعة: كفاية إن الصورة تتخزن مؤقتًا، ولو الإعلان اتمسح الصورة تختفي بسرعة
    upsert: false
  });

  if (error) {
    console.error("uploadListingImage:", error.message);
    return { error: error.message };
  }

  const publicUrl = db.storage.from(LISTING_BUCKET).getPublicUrl(path).data.publicUrl;
  return { url: publicUrl, path: path };
}

// بنمسح صورة من Storage. السياسات بتمنع مسح صور حد تاني،
// فلو اللينك مش بتاع المستخدم الحالي السيرفر بيرفض.
async function deleteListingImage(src) {
  if (!isStorageImage(src)) return false; // data URL أو لينك من النت: مفيش حاجة نمسحها

  const path = decodeURIComponent(src.slice(storagePrefix().length).split("?")[0]);
  const { error } = await db.storage.from(LISTING_BUCKET).remove([path]);

  if (error) {
    console.error("deleteListingImage:", error.message);
    return false;
  }

  return true;
}
