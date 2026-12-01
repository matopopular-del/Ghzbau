-- Doplní fotky k projektům a aktualitám, které byly založené bez nich.
update public.web_projects set photos = array['https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/dortmund.jpg']
  where title_de like 'Wohnen & Kita an der Bornstra%' and coalesce(cardinality(photos),0) = 0;
update public.web_projects set photos = array['https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/die-welle.jpg']
  where title_de like 'Die Welle K%' and coalesce(cardinality(photos),0) = 0;
update public.web_projects set photos = array['https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/wbgs-halle.jpg','https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/wbgs-bau.jpg','https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/halle.jpg']
  where title_de like 'Sechsfach-Sporthalle%' and coalesce(cardinality(photos),0) = 0;
update public.web_projects set photos = array['https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/duexx.jpg','https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/technikraum.jpg']
  where title_de like 'D_XX%' and coalesce(cardinality(photos),0) = 0;
update public.web_projects set photos = array['https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/radsport-luft.jpg','https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/radsport-bau.jpg','https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/monteure.jpg']
  where title_de like 'Radsportzentrum%' and coalesce(cardinality(photos),0) = 0;
update public.web_posts set photo = 'https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/dortmund.jpg'
  where category = 'project' and title_de like '%Dortmunder Nordstadt%' and photo is null;
update public.web_posts set photo = 'https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/monteure.jpg'
  where category = 'jobs' and photo is null;
update public.web_posts set photo = 'https://raw.githubusercontent.com/matopopular-del/Ghzbau/main/web/img/halle.jpg'
  where category = 'company' and title_de like '%neue Website%' and photo is null;
select title_de, cardinality(photos) as fotek from public.web_projects order by sort;
