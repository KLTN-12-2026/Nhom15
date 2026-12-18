
const router = require("express").Router();
const controller = require("../controllers/symptomChatController");

router.post("/", controller.ask);

module.exports = router;
