# Temperature and Public Trees in the Boroughs of Montréal

**Live map:** https://dyson-r.github.io/GEOG_464_My_project/site/

Right now, urban planners in Montréal cannot easily find out where the heat island effect can best be combatted through tree planting. The person I am building this for is urban planners. On my site, they can compare the surface temperature of each borough with its public trees, zoom in to see the hottest areas and the trees around them, and mark places where trees are needed. I am not trying to come up with planting strategies or methods this term.

## How the map works

| Zoom | What you see |
| --- | --- |
| Whole island (start) | The 19 boroughs, coloured by their average surface temperature |
| Zoom 13 and closer | Heat zones (30 m squares) instead of borough colours, and public trees grouped into green clusters that show how many trees they hold |
| Zoom 16 and closer | Every public tree as its own dot, coloured by tree type, with a popup (species, trunk diameter, planting date) |

Other features:

- **Borough temperature chart:** the boroughs from hottest to coolest. Clicking a bar zooms to that borough and opens its popup; clicking a borough on the map highlights its bar.
- **Most common tree species chart:** the top 10 species across all boroughs, or in the selected borough. Clicking a species shows only that species on the map, as clusters at zoom 13.
- **Tree types filter:** checkboxes to show one or several tree types (Norway maples, silver maples, ashes, lindens, etc.). Tree types in the same family share a colour in different shades.
- **Reset view** button, and a **Select a borough** menu on phones.
- **Points readers add** (see "What my map remembers" below).
- **About the Data** section on the page, explaining what the temperatures measure and what the tree data covers.
- If a data file does not load, the map says so in words instead of staying blank.

## About the data

- **Îlots de chaleur 2025** (images satellite), Ville de Montréal, via Données Québec, CC-BY 4.0, accessed 13/10/2026. https://donneesquebec.ca/recherche/dataset/vmtl-ilots-de-chaleur  
  Surface temperatures from a Landsat 8 image taken on 21 August 2025. I averaged the 30 m heat zones into one value per borough (leaving out water), and turned the zones into one image for the zoomed-in view.
- **Inventaire arbres publics – Fichier consolidé** (Arrondissements dans le système corporatif seulement), Ville de Montréal, CC-BY 4.0, accessed 13/10/2026. https://donnees.montreal.ca/dataset/arbres/resource/64e28fe6-ef37-437a-972d-d1d3f1f7d891  
  I kept species, trunk diameter and planting date, and split the trees into small files so the map only loads the trees on screen.
- **Arbres publics – Outremont**, Ville de Montréal, CC-BY 4.0, accessed 03/11/2026. https://www.donneesquebec.ca/recherche/dataset/vmtl-arbres/resource/05f06958-fa34-4c74-be23-2573074bfd6e  
  Outremont is not in the consolidated file, so I added its trees from this separate file. It only has Latin species names, so I translated them to the same English names the other boroughs use. It has no planting dates.
- **Limites administratives de l'agglomération de Montréal** (arrondissements et villes liées), Ville de Montréal, CC-BY 4.0, accessed 13/10/2026. https://www.donneesquebec.ca/recherche/dataset/vmtl-limites-administratives-agglomeration  
  Used to group the heat zones and trees by borough.
- **Basemap:** © OpenStreetMap contributors.

**Limits:** temperatures are surface temperatures (ground, roofs and pavement) on one summer day, not air temperatures. The tree data only covers public trees owned by the City. Anjou, LaSalle, Montréal-Nord, Saint-Laurent and L'Île-Bizard–Sainte-Geneviève are not in the City's tree inventory, so they show "No data". The island's 15 independent municipalities (such as Westmount) are not included.

**How the data is prepared:** in `notebooks/lab4_your_data.ipynb`. The large raw files are not in this repository (they are too big for GitHub); they can be downloaded from the links above.

## AI disclosure

Lane: Bring your own agent

I used Claude to go through each block of code and understand it, and to adapt the code from Lab 4 to my data and project goals. Claude also wrote notebook cells to prepare my data: averaging the heat zones per borough, turning the heat zones into an image, adding the Outremont trees and translating their species names, splitting the trees into small files, and making the cluster and species summary files. On the site, Claude wrote features such as loading trees by zoom, the tree clusters, the borough and species charts, the tree type filter, the error messages, and the phone layout. Claude also helped me format my readme I tested the changes, chose the features, colours and wording, and decided what to keep.

## After the demo

What is the map about: trees and the heat island effect, and how trees can affect temperature.  
What do the darkest colours mean: higher temperature.  
Basemap: © OpenStreetMap contributors.

## A3 feature: Temperature graph

For A3 I will add a graph, so that my reader can compare heat data from different boroughs and click on the different bars to zoom to the borough.  
It has depth because it responds in both directions: you can click on a bar and it will zoom to the borough, and if you click on the borough on the map it highlights the bar in the graph.  
I will know it works when it displays heat data for all boroughs and clicking on a bar changes where we are zoomed in on the map.  
My edge case is the five boroughs with no public tree data (Anjou, LaSalle, Montréal-Nord, Saint-Laurent and L'Île-Bizard–Sainte-Geneviève). Their rows must say "No data" instead of showing 0 trees per km², so a planner doesn't read missing data as "this borough has no trees". There should be no errors in the console.

Test 1. I click on Saint-Léonard in the graph.  
Expected: The map zooms to the borough, shows its popup with tree and temperature data, and the borough is outlined.  
Result: 

Test 2. With the Saint-Léonard popup open, I click on another borough on the map.  
Expected: The new borough's popup opens, it is outlined on the map, and its bar is highlighted in the graph instead of Saint-Léonard's.  
Result: 

Test 3. With the console open, I click Saint-Laurent in the graph, then zoom in over it.  
Expected: Its row and popup say "No data" for trees, almost no trees appear over Saint-Laurent (only a few along its edges, from neighbouring boroughs), and there are no red errors in the console.  
Result: 

## Pre-flight report (Lab 7)

| Check | Result | What I did |
| --- | --- | --- |
| 1. Cold start | pass | |
| 2. Read every label | pass | |
| 3. Ask twice | pass | |
| 4. The edge | pass | |
| 5. The data does not come | fault | Added a message box on the map that says which file did not load |
| 6. On a phone (size view and my phone) | fault | Changed the legend and dot size for phones |
| 7. Mouse in my pocket | pass | |
| 8. Accessibility audit | pass | |

## Part 3: what I found, and one fix

Evidence: Zoomed in and saw the heat island layer but not the trees, looked around before realizing they could zoom in more to find trees, did not notice the trees had popups.  
Severity: 2. The tester can see where the trees are but does not access all the information, which affects their understanding of the map.  
My change: Trees now appear earlier, as clusters from zoom 13 (the same zoom as the heat zones), so testers see them without searching. I also tried hover labels telling users to click the trees, but removed them.  
Recheck: Zoomed into the map and clicked on the tree points; better.

| # | What they did (evidence) | What I expected | Severity | Fix it? |
| --- | --- | --- | --- | --- |
| 1 | Looked around the map and saw that in the layer selector the streets could not be turned off. | Look around the site and explore the different elements | 1 | Yes: Streets removed from the layer selector |
| 2 | Zoomed in and saw the heat island layer but not the trees, looked around before realizing they could zoom in more to find trees, did not notice the trees had popups. | Zoom into the map and see heat island and tree data | 2 | Yes: trees shown as clusters from zoom 13 |
| 3 | On the phone, the user used the borough drop-down menu to find the boroughs but did not notice that clicking on a borough in the chart also highlighted it. | Click on either the borough in the chart or in the drop-down menu | 2 | Yes |
| 4 | Zoomed in and said that it is difficult to see the trees in heat zones of 28.3 to 30.3 °C because of colour blindness. | Zoom into the map and see the heat zones and trees | 3 | Yes |

## What my map remembers

My map remembers points that users add to the map. This is useful to my project because it lets planners add missing tree data, mark trees that are damaged or have been removed, mark hotspots, and show where it would be beneficial to plant trees. The four kinds of point are: Proposed planting site, Tree missing on map, Damaged/Removed tree, and Hotspot.

The points are shared: every reader sees every point. They are stored with Firebase (Cloud Firestore) on northamerica-northeast1 (Montréal) servers; the anonymous sign-in may run on servers outside Canada. Points only store a location, a type, a short note and an anonymous ID, so please do not add names or home addresses. I may delete any point, and I will delete all points at the end of the Fall 2026 term.

Users can only clear their own points, by selecting the point and clicking "Delete my point" in the popup.

This works through the `memory.js` file. One thing I understand about it: once you press "Add a point", your next click on the map is caught by memory.js (to place the point) instead of opening a borough or tree popup; after that, clicks go back to normal.