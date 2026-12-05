const auth=require('../controllers/authController'),User=require('../models/User');
module.exports=async body=>{const user=await User.create({fullName:body.fullName,phoneNumber:body.phoneNumber,password:auth.hashPassword(body.password),role:'User',isFirstLogin:true});return {data:auth.signToken({id:user._id,role:user.role,ver:0}),user:{id:String(user._id)}};};
