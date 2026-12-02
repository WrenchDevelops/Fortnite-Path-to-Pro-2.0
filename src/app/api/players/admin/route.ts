import {NextResponse} from 'next/server';
import {adminDirectory,isDirectoryAdmin} from '../../../../lib/players/admin-preview';
export const runtime='nodejs'; export const dynamic='force-dynamic';
export async function GET(request:Request) {
 const headers={'Cache-Control':'private, no-store',Vary:'Authorization'};
 if(!await isDirectoryAdmin(request)) return NextResponse.json({error:'Forbidden'},{status:403,headers});
 const params=new URL(request.url).searchParams;
 if(params.get('check')==='1')return NextResponse.json({admin:true},{headers});
 const value=(key:string,max=80)=>(params.get(key)||'').trim().slice(0,max);
 const numeric=(key:string)=>/^\d{1,15}$/.test(value(key))?value(key):'';
 try {return NextResponse.json(await adminDirectory({query:value('q'),region:value('region'),role:value('role'),tier:value('tier'),min:numeric('min'),max:numeric('max'),sort:value('sort')==='highest'?'highest':value('sort')==='lowest'?'lowest':'complete',cursor:value('cursor',6)}),{headers});}
 catch(error){console.error('Admin player preview failed',error instanceof Error?error.message:'Unknown error');return NextResponse.json({error:'Preview unavailable'},{status:503,headers});}
}
