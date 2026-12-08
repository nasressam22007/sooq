/* فاضل - الاتصال بقاعدة البيانات (Supabase)
   الملف ده هو المكان الوحيد اللي بيكلم السيرفر.

   المفتاح اللي تحت ده "publishable" ومسموح يبقى في الكود، لأنه مش بيدي
   أي صلاحية زيادة: الجدول محمي بـ Row Level Security، فالزائر بيقرا بس،
   والمستخدم المسجل بيضيف إعلان بإسمه، وبيعدل ويمسح إعلاناته هو بس. */

const SUPABASE_URL = "https://pqfftnnogsbaidzbmdtb.supabase.co";
const SUPABASE_KEY = "sb_publishable_bRTFoVF-C4ydt4HrqAnSkA_PAh6uoUR";

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let allListings = [];      // الإعلانات اللي جاية من قاعدة البيانات
let listingsError = null;  // آخر خطأ لو حصل

// بنحوّل صف الجدول لشكل الإعلان اللي الصفحات بتستعمله
function rowToListing(row) {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    price: row.price,
    unit: row.unit || "",
    city: row.city,
    postedAt: row.created_at,
    featured: row.featured,
    isNew: isRecent(row.created_at),
    seller: row.seller,
    whatsapp: row.whatsapp,
    image: row.image,
    description: row.description,
    userId: row.user_id || null,
    // الإعلان التجريبي هو اللي ملهوش صاحب، وبنقفل التواصل عليه
    isDemo: !row.user_id
  };
}

// الإعلان بياخد بادج "جديد" لو نزل في آخر 3 أيام
function isRecent(iso) {
  const then = new Date(iso).getTime();
  if (isNaN(then)) return false;
  return Date.now() - then < 3 * 24 * 60 * 60 * 1000;
}

// بنجيب كل الإعلانات مرة واحدة، والفلترة والترتيب بيفضلوا في المتصفح زي الأول
async function loadListings() {
  const { data, error } = await db
    .from("listings")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    listingsError = error;
    allListings = [];
    return;
  }

  listingsError = null;
  allListings = data.map(rowToListing);
}

function getAllListings() {
  return allListings;
}

function getListingById(id) {
  const number = Number(id);
  return allListings.find(function (item) { return item.id === number; }) || null;
}

// بنضيف إعلان جديد بإسم المستخدم الحالي
async function createListing(listing, userId) {
  const { data, error } = await db
    .from("listings")
    .insert({
      user_id: userId,
      title: listing.title,
      category: listing.category,
      price: listing.price,
      city: listing.city,
      description: listing.description,
      seller: listing.seller,
      whatsapp: listing.whatsapp,
      image: listing.image
    })
    .select()
    .single();

  if (error) {
    console.error("createListing:", error.message);
    return null;
  }

  return rowToListing(data);
}

// بنعدل إعلان - قاعدة البيانات بترفض لو الإعلان مش بتاع المستخدم
async function updateListing(id, fields) {
  const { data, error } = await db
    .from("listings")
    .update({
      title: fields.title,
      category: fields.category,
      price: fields.price,
      city: fields.city,
      description: fields.description,
      seller: fields.seller,
      whatsapp: fields.whatsapp,
      image: fields.image
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("updateListing:", error.message);
    return null;
  }

  return rowToListing(data);
}

// بنمسح إعلان - نفس الحكاية، لازم يكون صاحبه
async function deleteListing(id) {
  // بنجيب لينك الصورة الأول، عشان نمسحها من Storage بعد ما الإعلان يتمسح
  const { data: row } = await db.from("listings").select("image").eq("id", id).maybeSingle();

  const { error } = await db.from("listings").delete().eq("id", id);

  if (error) {
    console.error("deleteListing:", error.message);
    return false;
  }

  // الصورة بتتمسح من Storage كمان (لو كانت مرفوعة عليه). لو كانت صورة إعلان
  // قديم جوه الجدول أو لينك من النت، الدالة دي مش بتعمل حاجة.
  if (row && row.image) await deleteListingImage(row.image);

  return true;
}

// إعلانات المستخدم الحالي بس
async function fetchMyListings(userId) {
  const { data, error } = await db
    .from("listings")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("fetchMyListings:", error.message);
    return null;
  }

  return data.map(rowToListing);
}
