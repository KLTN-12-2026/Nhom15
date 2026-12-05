const router=require('express').Router();
const {allow}=require('../middleware/session');
const controller=require('../controllers/aiSuggestionController');
router.use(allow('Doctor','HeadDoctor'));
router.get('/visits/:visitId/suggestions',controller.context);
router.post('/visits/:visitId/suggestions',controller.create);
router.get('/visits/:visitId/suggestions/:id',controller.get);
router.put('/visits/:visitId/suggestions/:id/review',controller.review);
module.exports=router;
