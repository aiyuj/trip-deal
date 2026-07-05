import { mrtPost } from './client';

export async function createMylink(targetUrl: string): Promise<string> {
  const data = await mrtPost<{ mylink: string; mylinkId: number }>('/v1/mylink', { targetUrl }, 43200);
  return data.mylink;
}
