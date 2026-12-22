import { app, ipcMain, shell } from "electron";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

async function request(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(11000) });
  if (!response.ok) throw new Error("Serviço indisponível");
  return response;
}

// The home panel remounts after each search. Share in-flight requests and short-lived results.
function cacheOne<T>(load:(key:string)=>Promise<T>,ttl:number){
  let entry:{key:string;until:number;value:Promise<T>}|undefined;
  return (key:string,refresh:boolean)=>{
    if(!refresh && entry?.key===key && Date.now()<entry.until)return entry.value;
    const value=load(key);
    entry={key,value,until:Date.now()+ttl};
    value.catch(()=>{if(entry?.value===value)entry=undefined});
    return value;
  };
}
export function registerWidgets() {
  const weather=cacheOne(async url=>(await request(url)).json(),900000);
  const headlines=cacheOne(async url=>(await request(url)).text(),600000);
  const file = path.join(app.getPath("userData"), "widgets.json");
  let pending = Promise.resolve();
  ipcMain.handle("widgets:load", async () => {
    await pending;
    try { return JSON.parse(await readFile(file, "utf8")); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
  });
  ipcMain.handle("widgets:save", (_, data) => {
    const task = pending.then(async () => {
      await writeFile(file + ".tmp", JSON.stringify(data), "utf8");
      await rename(file + ".tmp", file);
    });
    pending = task.catch(() => {});
    return task;
  });
  ipcMain.handle("widgets:cities", async (_, name: string) => {
    const response = await request("https://geocoding-api.open-meteo.com/v1/search?language=pt&count=5&name=" + encodeURIComponent(name.slice(0,80)));
    const data = await response.json();
    return (data.results ?? []).map((place: {name:string; admin1:string; country_code:string; latitude:number; longitude:number}) => ({
      name: [...new Set([place.name, place.admin1, place.country_code].filter(Boolean))].join(" · "),
      lat: place.latitude, lon: place.longitude
    }));
  });
  ipcMain.handle("widgets:weather", async (_, lat: number, lon: number, refresh=false) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("Cidade inválida");
    return weather("https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
      "&current=temperature_2m,weather_code,apparent_temperature,relative_humidity_2m,wind_speed_10m,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code&forecast_days=4&timezone=auto",refresh);
  });
  ipcMain.handle("widgets:news", async (_, source,refresh=false) => {
    return headlines(source === "g1" ? "https://g1.globo.com/rss/g1/" : "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml",refresh);
  });
  ipcMain.handle("widgets:article", (_, address: string) => {
    const url = new URL(address);
    if (url.origin !== "https://g1.globo.com" && url.origin !== "https://agenciabrasil.ebc.com.br") throw new Error("Link inválido");
    return shell.openExternal(url.href);
  });
}
