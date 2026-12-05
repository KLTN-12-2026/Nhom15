const C = require('../utils/care');
const access = require('../utils/clinicalAccess');
exports.visit = async (req,res,next) => { try { await access.assertVisit(req.user,C.id(req.params.visitId || req.params.id)); next(); } catch(e) { C.handleError(e,res); } };
exports.order = Model => async (req,res,next) => {
 try { const row=await Model.findById(C.id(req.params.id)).select('visitId').lean(); if(row) await access.assertVisit(req.user,String(row.visitId)); next(); } catch(e){C.handleError(e,res);}
};
