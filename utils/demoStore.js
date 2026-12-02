const mongoose = require("mongoose");
const initData = require("../init/data.js");

const CATEGORIES = [
  "Beachfront",
  "Cabins",
  "Omg",
  "Lake",
  "Design",
  "Amazing Pools",
  "Farms",
  "Amazing Views",
  "Rooms",
  "Lakefront",
  "Tiny Homes",
  "Countryside",
  "Treehouse",
  "Trending",
  "Tropical",
  "National Parks",
  "Casties",
  "Camping",
  "Top Of The World",
  "Luxe",
  "Iconic Cities",
  "Earth Homes",
];

const demoListings = initData.data.map((item, idx) => ({
  ...item,
  _id: `65fbc1dc8ee2ccda05f719${String(idx).padStart(2, "0")}`,
  owner: {
    _id: "65fbc1dc8ee2ccda05f7194e",
    username: "StayNovaaa",
  },
  category: [
    CATEGORIES[idx % CATEGORIES.length],
    CATEGORIES[(idx + 5) % CATEGORIES.length],
  ],
  reviews: [],
}));

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

function getAllListings() {
  return [...demoListings].reverse();
}

function getListingById(id) {
  return demoListings.find((item) => item._id === id) || null;
}

function filterListingsByCategory(category) {
  return demoListings.filter(
    (item) => Array.isArray(item.category) && item.category.includes(category)
  );
}

function searchListings(element, intValue, intDec) {
  const escaped = element.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(escaped, "i");
  const byTitle = demoListings.filter((item) => regex.test(item.title));
  if (byTitle.length) return { results: byTitle, label: "Title" };

  const byCategory = demoListings.filter(
    (item) => Array.isArray(item.category) && item.category.some((c) => regex.test(c))
  );
  if (byCategory.length) return { results: byCategory.reverse(), label: "Category" };

  const byCountry = demoListings.filter((item) => regex.test(item.country));
  if (byCountry.length) return { results: byCountry.reverse(), label: "Country" };

  const byLocation = demoListings.filter((item) => regex.test(item.location));
  if (byLocation.length) return { results: byLocation.reverse(), label: "Location" };

  if (intDec) {
    const byPrice = demoListings
      .filter((item) => item.price <= intValue)
      .sort((a, b) => a.price - b.price);
    if (byPrice.length) {
      return { results: byPrice, label: `less than Rs ${intValue}` };
    }
  }

  return { results: [], label: null };
}

module.exports = {
  isDbConnected,
  getAllListings,
  getListingById,
  filterListingsByCategory,
  searchListings,
};
