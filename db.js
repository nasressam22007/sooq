/* سوق - الاتصال بقاعدة البيانات (Supabase)
   الملف ده هو المكان الوحيد اللي بيكلم السيرفر.

   المفتاح اللي تحت ده "publishable" ومسموح يبقى في الكود، لأنه مش بيدي
   أي صلاحية زيادة: الجدول محمي بـ Row Level Security، والزائر العادي
   يقدر يقرأ الإعلانات ويضيف إعلان جديد بس - مش يعدل ولا يمسح حاجة حد تانية. */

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
    description: row.description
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

// بنضيف إعلان جديد في الجدول، وبترجع الإعلان بعد ما اتحفظ (أو null لو فشل)
async function createListing(listing) {
  const { data, error } = await db
    .from("listings")
    .insert({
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
