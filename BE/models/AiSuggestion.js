const mongoose=require('mongoose');
const {Schema}=mongoose;
const inputSchema=new Schema({symptoms:{type:String,required:true,maxlength:5000},reason:{type:String,maxlength:1000,default:''},ageYears:{type:Number,min:0,max:130,default:null},gender:{type:String,enum:['Nam','Nữ','Khác',null],default:null},vitals:{type:Schema.Types.Mixed,default:{}},history:{type:String,maxlength:12000,default:''},examination:{type:String,maxlength:10000,default:''},results:{type:[String],default:[]}},{_id:false,strict:'throw'});
const schema=new Schema({
 visitId:{type:Schema.Types.ObjectId,ref:'Visit',required:true,immutable:true},
 patientId:{type:Schema.Types.ObjectId,ref:'Patient',required:true,immutable:true},
 doctorId:{type:Schema.Types.ObjectId,ref:'Doctor',required:true,immutable:true},
 requestedByUserId:{type:Schema.Types.ObjectId,ref:'User',required:true,immutable:true},
 provider:{type:String,enum:['gemini'],default:'gemini',required:true},model:{type:String,required:true},promptVersion:{type:String,required:true},
 scope:{type:String,enum:['educational_demo'],default:'educational_demo',required:true},syntheticAcknowledged:{type:Boolean,required:true,validate:v=>v===true},
 requestId:{type:String,required:true,unique:true,immutable:true},sourceHash:{type:String,required:true,match:/^[a-f0-9]{64}$/},
 inputSnapshot:{type:inputSchema,required:true},
 status:{type:String,enum:['pending','completed','failed'],default:'pending',required:true},active:{type:Boolean,default:true,required:true},
 review:{decision:{type:String,enum:['accepted','edited','dismissed']},notes:{type:String,maxlength:5000},reviewedBy:{type:Schema.Types.ObjectId,ref:'User'},reviewedAt:Date}, reviewVersion:{type:Number,default:0}, reviewHistory:{type:[Schema.Types.Mixed],default:[]},
 output:{type:Schema.Types.Mixed,default:undefined},errorCode:{type:String,maxlength:100},errorMessage:{type:String,maxlength:1000},
 deadlineAt:{type:Date,required:true},finishedAt:Date,providerModelVersion:{type:String,maxlength:150}
},{timestamps:true,collection:'aisuggestions',bufferCommands:false,strict:'throw'});
schema.index({visitId:1},{unique:true,partialFilterExpression:{active:true}});
schema.index({visitId:1,createdAt:-1});schema.index({requestedByUserId:1,createdAt:-1});
module.exports=mongoose.model('AiSuggestion',schema);
