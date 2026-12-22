'use strict';
const {wardrobe,outfits,rules} = window.DEMO_CONTEXT;
const byId=Object.fromEntries(wardrobe.items.map(item=>[item.id,item]));
const state={temperature:12,rain:false,band:'cool',selected:null,slot:null,all:false,screen:'today',category:'all'};
const el=id=>document.getElementById(id);
const names={cold:['Тёплый минимализм','Уютный ритм'],cool:['Спокойная классика','Городской ритм'],mild:['Лёгкое настроение','Мягкие линии'],hot:['Легко и просто','Летний ритм']};
function bandFor(temperature){return rules.bands.find(b=>(b.minInclusive===null||temperature>=b.minInclusive)&&(b.maxExclusive===null||temperature<b.maxExclusive)).id;}
function suitable(item){return item.weatherBands.includes(state.band)&&(!state.rain||!['shoes','outerwear'].includes(item.category)||item.rainSuitable);}
function photo(item){return `<div class="photo-wrap" data-category="${item.category}"><img src="${item.image}" alt="${item.name}" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span class="image-fallback">${item.name}<br>Фото недоступно</span></div>`;}
function renderLooks(){
 el('weather-summary').textContent=`${state.temperature>0?'+':''}${state.temperature}° · ${state.rain?'дождь':'без осадков'}`;
 el('weather-icon').textContent=state.rain?'☂':'☀';
 const looks=outfits.outfits.filter(look=>look.weatherBand===state.band&&look.itemIds.every(id=>suitable(byId[id])));
 el('looks-count').textContent=looks.length;
 el('outfits').innerHTML=looks.length?looks.map((look,index)=>`<article class="outfit-card"><div class="collage"><span class="look-number">ОБРАЗ 0${index+1}</span>${look.itemIds.map(id=>photo(byId[id])).join('')}</div><div class="card-content"><span class="look-tag">На работу · ${look.itemIds.length} вещи</span><h3>${names[state.band][index]}</h3><p>${index===0?'Лаконично, расслабленно, по-твоему.':'Знакомые вещи в новом сочетании.'}</p><button class="primary full" type="button" data-look="${look.id}">Посмотреть образ <span aria-hidden="true">↗</span></button></div></article>`).join(''):'<p class="empty">Для этой погоды в демо пока нет сочетаний.</p>';
}
function showScreen(screen){
 state.screen=screen;state.selected=null;state.slot=null;
 el('today-screen').hidden=screen!=='today';el('wardrobe-screen').hidden=screen!=='wardrobe';el('details').hidden=true;
 for(const name of ['today','wardrobe']){const button=el('nav-'+name);button.classList.toggle('active',screen===name);if(screen===name)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}
 if(screen==='wardrobe')renderWardrobe();
 window.scrollTo({top:0,behavior:'instant'});
}
function renderWardrobe(){
 const items=wardrobe.items.filter(item=>state.category==='all'||item.category===state.category||(state.category==='outerwear'&&item.category==='layer'));
 el('wardrobe-items').innerHTML=items.map(item=>`<article class="item">${photo(item)}<h3>${item.name}</h3><p>${item.sourceBrand} · пример вещи</p></article>`).join('');
}
function renderDetails(){
 el('today-screen').hidden=true;el('wardrobe-screen').hidden=true;el('details').hidden=false;
 const index=state.selected.id.endsWith('-a')?0:1;
 el('details-title').textContent=names[state.selected.weatherBand][index];
 el('detail-collage').innerHTML=state.selected.itemIds.map(id=>photo(byId[id])).join('');
 const mismatch=state.selected.itemIds.some(id=>!suitable(byId[id]));
 el('outfit-warning').hidden=!mismatch;el('outfit-warning').textContent='Эта вещь не подходит под выбранную погоду. Можно оставить её или выбрать другую.';
 el('items').innerHTML=state.selected.itemIds.map((id,index)=>{const item=byId[id];return `<article class="item">${photo(item)}<h3>${item.name}</h3><p>${item.sourceBrand} · демо</p><button class="secondary" type="button" data-slot="${index}" aria-label="Заменить: ${item.name}">Заменить ↗</button></article>`;}).join('');
}
function renderReplacements(){
 const current=byId[state.selected.itemIds[state.slot]];
 el('replacement-title').textContent='Немного по-другому';
 el('replacement-description').textContent=`Меняем: ${current.name.toLowerCase()}. ${state.all?'Все вещи этой категории.':'Сначала — подходящее по погоде.'}`;
 el('toggle-all').textContent=state.all?'Только подходящие по погоде ↗':'Показать все в категории ↗';el('toggle-all').setAttribute('aria-pressed',String(state.all));
 const candidates=wardrobe.items.filter(item=>item.category===current.category&&item.id!==current.id&&(state.all||suitable(item)));
 el('replacement-items').innerHTML=candidates.length?candidates.map(item=>`<article class="item">${photo(item)}<h3>${item.name}</h3><p>${suitable(item)?'Подходит по погоде':'Не подходит по погоде'}</p><button class="primary" type="button" data-replace="${item.id}" aria-label="Выбрать: ${item.name}">Выбрать</button></article>`).join(''):'<p class="empty">Подходящей замены в демо пока нет. Посмотри все вещи категории.</p>';
}
// Give a useful label if an external product image becomes unavailable.
 document.addEventListener('error',event=>{if(event.target.tagName==='IMG')event.target.closest('.photo-wrap')?.classList.add('failed');},true);
el('open-weather').addEventListener('click',()=>el('weather-dialog').showModal());
el('weather-form').addEventListener('submit',event=>{event.preventDefault();const temperature=el('temperature').valueAsNumber;if(!Number.isFinite(temperature)||!el('weather-form').reportValidity())return;state.temperature=temperature;state.rain=el('precipitation').value==='rain';state.band=bandFor(temperature);renderLooks();el('weather-dialog').close();});
el('outfits').addEventListener('click',event=>{const button=event.target.closest('[data-look]');if(!button)return;const look=outfits.outfits.find(l=>l.id===button.dataset.look);state.selected={...look,itemIds:[...look.itemIds]};state.slot=null;renderDetails();window.scrollTo({top:0,behavior:'instant'});el('details-title').focus({preventScroll:true});});
el('items').addEventListener('click',event=>{const button=event.target.closest('[data-slot]');if(!button)return;state.slot=Number(button.dataset.slot);state.all=false;renderReplacements();el('replacement').showModal();});
el('replacement-items').addEventListener('click',event=>{const button=event.target.closest('[data-replace]');if(!button)return;const slot=state.slot;state.selected.itemIds[slot]=button.dataset.replace;el('replacement').close();state.slot=null;renderDetails();el('items').querySelector(`[data-slot="${slot}"]`).focus({preventScroll:true});});
el('toggle-all').addEventListener('click',()=>{state.all=!state.all;renderReplacements();});
el('cancel-replacement').addEventListener('click',()=>el('replacement').close());
el('close-details').addEventListener('click',()=>showScreen('today'));
el('nav-today').addEventListener('click',()=>showScreen('today'));el('nav-wardrobe').addEventListener('click',()=>showScreen('wardrobe'));
function about(){el('about-dialog').showModal();}
el('nav-about').addEventListener('click',about);el('open-about').addEventListener('click',about);
document.querySelector('.wordmark').addEventListener('click',event=>{event.preventDefault();showScreen('today');});
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>el(button.dataset.close).close()));
el('category-tabs').addEventListener('click',event=>{const button=event.target.closest('[data-category]');if(!button)return;state.category=button.dataset.category;el('category-tabs').querySelectorAll('button').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});renderWardrobe();});
el('photo-credits').innerHTML=wardrobe.items.map(item=>`<a href="${item.sourceUrl}" target="_blank" rel="noopener noreferrer">${item.name} · ${item.sourceBrand} ↗</a>`).join('');
renderLooks();
