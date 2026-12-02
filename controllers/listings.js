const Listing = require("../models/listing");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");
const {
  isDbConnected,
  getAllListings,
  getListingById,
  filterListingsByCategory,
  searchListings,
} = require("../utils/demoStore");

function getGeocodingClient() {
  const mapToken = process.env.MAP_TOKEN;
  if (!mapToken) return null;
  try {
    return mbxGeocoding({ accessToken: mapToken });
  } catch (err) {
    console.warn("Invalid MAP_TOKEN:", err.message);
    return null;
  }
}

module.exports.index = async (req, res, next) => {
  if (!isDbConnected()) {
    return res.render("listings/index.ejs", { allListing: getAllListings() });
  }
  let allListing = await Listing.find().sort({ _id: -1 });
  res.render("listings/index.ejs", { allListing });
};

module.exports.renderNewForm = (req, res) => {
  res.render("listings/new.ejs");
};

module.exports.createListing = async (req, res, next) => {
  if (!isDbConnected()) {
    req.flash("error", "Database is not connected (running in demo mode).");
    return res.redirect("/listings");
  }
  let geometry = { type: "Point", coordinates: [77.209, 28.6139] };
  const geocodingClient = getGeocodingClient();
  if (geocodingClient) {
    try {
      let response = await geocodingClient
        .forwardGeocode({
          query: `${req.body.listing.location},${req.body.listing.country}`,
          limit: 1,
        })
        .send();
      if (response.body.features && response.body.features.length > 0) {
        geometry = response.body.features[0].geometry;
      }
    } catch (err) {
      console.warn("Geocoding failed:", err.message);
    }
  }
  if (!req.file) {
    req.flash("error", "Please upload a listing image.");
    return res.redirect("/listings/new");
  }
  let url = req.file.path;
  let filename = req.file.filename;
  const newListing = new Listing(req.body.listing);
  newListing.owner = req.user._id;
  newListing.image = { url, filename };
  newListing.geometry = geometry;
  await newListing.save();
  req.flash("success", "New Listing Created!");
  res.redirect("/listings");
};

module.exports.showListing = async (req, res, next) => {
  let { id } = req.params;
  if (!isDbConnected()) {
    const listing = getListingById(id);
    if (!listing) {
      req.flash("error", "Listing you requested for does not exist!");
      return res.redirect("/listings");
    }
    return res.render("listings/show.ejs", { listing });
  }
  let listing = await Listing.findById(id)
    .populate({ path: "reviews", populate: { path: "author" } })
    .populate("owner");

  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }
  res.render("listings/show.ejs", { listing });
};

module.exports.renderEditForm = async (req, res, next) => {
  let { id } = req.params;
  let listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }
  let originalImage = listing.image && listing.image.url ? listing.image.url : "";
  originalImage = originalImage.replace("/upload", "/upload/w_200,h_150");
  res.render("listings/edit.ejs", { listing, originalImage });
};

module.exports.updateListing = async (req, res, next) => {
  let { id } = req.params;
  let updateListing = req.body.listing;
  let listing = await Listing.findByIdAndUpdate(id, updateListing);
  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }

  const geocodingClient = getGeocodingClient();
  if (geocodingClient) {
    try {
      let response = await geocodingClient
        .forwardGeocode({
          query: `${req.body.listing.location},${req.body.listing.country}`,
          limit: 1,
        })
        .send();
      if (response.body.features && response.body.features.length > 0) {
        listing.geometry = response.body.features[0].geometry;
      }
    } catch (err) {
      console.warn("Geocoding failed:", err.message);
    }
  }
  if (typeof req.file != "undefined") {
    let url = req.file.path;
    let filename = req.file.filename;
    listing.image = { url, filename };
  }
  await listing.save();
  req.flash("success", "Listing Updated!");
  res.redirect(`/listings/${id}`);
};

module.exports.destroyListing = async (req, res, next) => {
  let { id } = req.params;
  let deleteListing = await Listing.findByIdAndDelete(id);
  console.log(deleteListing);
  req.flash("success", "Listing Deleted!");
  console.log("delete");
  res.redirect("/listings");
};

module.exports.filter = async (req, res, next) => {
  let { id } = req.params;
  if (!isDbConnected()) {
    const allListing = filterListingsByCategory(id);
    if (allListing.length != 0) {
      res.locals.success = `Listings Find by ${id}`;
      return res.render("listings/index.ejs", { allListing });
    }
    req.flash("error", "Listings is not here !!!");
    return res.redirect("/listings");
  }
  const intValue = parseInt(element, 10); // 10 for decimal return - int ya NaN
  const intDec = Number.isInteger(intValue); // check intValue is Number & Not Number return - true ya false

  if (!isDbConnected()) {
    const { results, label } = searchListings(element, intValue, intDec);
    if (results.length) {
      res.locals.success = `Listings searched by ${label}`;
      return res.render("listings/index.ejs", { allListing: results });
    }
    req.flash("error", "Listings is not here !!!");
    return res.redirect("/listings");
  }

  let allListing = await Listing.find({ category: { $all: [id] } });
  console.log(allListing);
  if (allListing.length != 0) {
    res.locals.success = `Listings Find by ${id}`;
    res.render("listings/index.ejs", { allListing });
  } else {
    req.flash("error", "Listings is not here !!!");
    res.redirect("/listings");
  }
};

module.exports.filterbtn = (req, res, next) => {
  res.render("includes/filterbtn.ejs");
};

module.exports.search = async (req, res) => {
  let input = (req.query.q || "").trim().replace(/\s+/g, " "); // remove start and end space and middle space remove and middle add one space------
  if (input == "" || input == " ") {
    //search value empty
    req.flash("error", "Search value empty !!!");
    return res.redirect("/listings");
  }

  // convert every word 1st latter capital and other small---------------
  let data = input.split("");
  let element = "";
  let flag = false;
  for (let index = 0; index < data.length; index++) {
    if (index == 0 || flag) {
      element = element + data[index].toUpperCase();
    } else {
      element = element + data[index].toLowerCase();
    }
    flag = data[index] == " ";
  }
  console.log(element);

  const intValue = parseInt(element, 10); // 10 for decimal return - int ya NaN
  const intDec = Number.isInteger(intValue); // check intValue is Number & Not Number return - true ya false

  if (!isDbConnected()) {
    const { results, label } = searchListings(element, intValue, intDec);
    if (results.length) {
      res.locals.success = `Listings searched by ${label}`;
      return res.render("listings/index.ejs", { allListing: results });
    }
    req.flash("error", "Listings is not here !!!");
    return res.redirect("/listings");
  }

  let allListing = await Listing.find({
    title: { $regex: element, $options: "i" },
  });
  if (allListing.length != 0) {
    res.locals.success = "Listings searched by Title";
    res.render("listings/index.ejs", { allListing });
    return;
  }
  if (allListing.length == 0) {
    allListing = await Listing.find({
      category: { $regex: element, $options: "i" },
    }).sort({ _id: -1 });
    if (allListing.length != 0) {
      res.locals.success = "Listings searched by Category";
      res.render("listings/index.ejs", { allListing });
      return;
    }
  }
  if (allListing.length == 0) {
    allListing = await Listing.find({
      country: { $regex: element, $options: "i" },
    }).sort({ _id: -1 });
    if (allListing.length != 0) {
      res.locals.success = "Listings searched by Country";
      res.render("listings/index.ejs", { allListing });
      return;
    }
  }
  if (allListing.length == 0) {
    allListing = await Listing.find({
      location: { $regex: element, $options: "i" },
    }).sort({ _id: -1 });
    if (allListing.length != 0) {
      res.locals.success = "Listings searched by Location";
      res.render("listings/index.ejs", { allListing });
      return;
    }
  }
  if (allListing.length == 0 && intDec) {
    allListing = await Listing.find({ price: { $lte: intValue } }).sort({
      price: 1,
    });
    if (allListing.length != 0) {
      res.locals.success = `Listings searched for less than Rs ${intValue}`;
      res.render("listings/index.ejs", { allListing });
      return;
    }
  }
  if (allListing.length == 0) {
    req.flash("error", "Listings is not here !!!");
    res.redirect("/listings");
  }
};
