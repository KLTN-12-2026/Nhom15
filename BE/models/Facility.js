const mongoose=require('mongoose');
module.exports=mongoose.model('Facility',new mongoose.Schema({_id:{type:String,match:/^[A-Z0-9_-]{1,30}$/},name:{type:String,required:true,maxlength:150},address:{type:String,default:'',maxlength:500},isActive:{type:Boolean,default:true},version:{type:Number,default:0}},{timestamps:true,collection:'facilities',bufferCommands:false}));
