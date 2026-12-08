declare module '*/save-result.js' {
  export function onRequest(context: { request: Request }): Promise<Response>
}
