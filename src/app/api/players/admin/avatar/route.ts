import { isDirectoryAdmin, previewAvatar } from '../../../../../lib/players/admin-preview';
import { readPublicAvatar } from '../../../../../lib/sharing/public-profile';
export const runtime='nodejs'; export const dynamic='force-dynamic';
export async function GET(request:Request) {
 const headers={'Cache-Control':'private, no-store',Vary:'Authorization'};
 if(!await isDirectoryAdmin(request))return new Response(null,{status:403,headers});
 const source=await previewAvatar(new URL(request.url).searchParams.get('id')||'');
 const image=source?await readPublicAvatar(source):null;
 if(!image)return new Response(null,{status:404,headers});
 return new Response(new Uint8Array(image.bytes),{headers:{...headers,'Content-Type':image.type,'X-Content-Type-Options':'nosniff'}});
}
