const mongoose = require("mongoose");

// H1B/H4 changes only. The same UUID is reused on every delivery attempt.
const schema = new mongoose.Schema({
  _id: String,
  at: { type: Date, index: true },
  location: String
});
schema.statics.validClick = function (c) {
  return typeof c?.id === "string" &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(c.id) &&
    Number.isSafeInteger(c.at) && c.at > 0 && c.at <= Date.now() + 300000 &&
    typeof c.location === "string" && /^[A-Z0-9 .()/-]{1,80}$/.test(c.location);
};
module.exports = mongoose.model("H1PostClick", schema);
module.exports.Sighting = mongoose.model("H1DateSighting", new mongoose.Schema({
  _id: String, at: {type:Date,index:true}, location:String, dates:[String]
}));
