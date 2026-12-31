// Run with node --env-file=.env.local scripts/check-grooming.mjs.
// Read-only checks. Never print connection details, request bodies or customer data.
import nodemailer from "nodemailer";
const env = process.env;
const url = new URL(env.SUPABASE_URL);
if (url.protocol !== "https:" || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname)) throw Error("Unexpected project host");
const key=env.SUPABASE_SERVICE_ROLE_KEY;
const headers={apikey:key,Authorization:"Bearer "+key};
async function probe(label,path,auth,inspect){
 try{
 const response=await fetch(path,{headers:auth,redirect:"error",signal:AbortSignal.timeout(10000)});
 console.log(label,response.status,response.ok && inspect ? inspect(await response.json()):"");
 }catch(error){console.log(label,error.cause?.code||error.name)}
}
for(const table of ["customers","dogs","sessions","updates","photos","health_checks","staff","staff_history","reports","ledger","messages"]){
 try {
  const response=await fetch(new URL("/rest/v1/grooming_"+table+"?limit=1",url),{
   method:"HEAD",headers:{...headers,Prefer:"count=exact"},redirect:"error",signal:AbortSignal.timeout(10000)
  });
  console.log(table,response.status,response.headers.get("content-range")?.split("/").pop()??"");
 } catch(error){console.log(table,error.cause?.code||error.name)}
}
await probe("bucket",new URL("/storage/v1/bucket/"+encodeURIComponent(env.SUPABASE_GROOMING_BUCKET||"grooming-photos"),url),headers,x=>x.public?"PUBLIC":"private");
if(process.argv.includes("--database-only"))process.exit(0);
const host=env.SQUARE_ENVIRONMENT==="sandbox"?"https://connect.squareupsandbox.com":"https://connect.squareup.com";
await probe("Square",host+"/v2/locations",{Authorization:"Bearer "+env.SQUARE_ACCESS_TOKEN,"Square-Version":env.SQUARE_VERSION},x=>"locations "+x.locations?.length);
const port=Number(env.SMTP_PORT);
if(env.SMTP_HOST&&port&&env.SMTP_USER&&env.SMTP_PASS){
 const transport=nodemailer.createTransport({host:env.SMTP_HOST,port,secure:port===465,requireTLS:true,auth:{user:env.SMTP_USER,pass:env.SMTP_PASS},connectionTimeout:8000,socketTimeout:10000,greetingTimeout:8000})
 try{await transport.verify();console.log("SMTP verified")}catch(error){console.log("SMTP",error.code,error.responseCode||"")}finally{transport.close()}
}
