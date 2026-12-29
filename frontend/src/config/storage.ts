// 保留开发环境已有的浏览器偏好键。
export function preferenceKey(key: string, production = import.meta.env.PROD) {
  return production ? "production." + key : key;
}

export function sourceVariable(source: string, production = import.meta.env.PROD) {
  const key = source === "pixabay" ? "PIXABAY_API_KEY" : "UNSPLASH_ACCESS_KEY";
  return production ? "WALLPAPER_PROD_" + key : key;
}
