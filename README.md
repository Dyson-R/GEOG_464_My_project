# GEOG 464 Project
https://dyson-r.github.io/GEOG_464_My_project/site/
```
Right now, Urban planners in Montreal cannot easily find out where heat island eggect can best be combatted through tree planting. The person I am building this for is Urban planners. On my site, they will be able to identify temperature as well as tree data per borough. I am not going to try to come up with planting trategies or methods this term. "The two datasets I would start with are Îlots de chaleur 2025 and Inventaire arbres publics - Fichier consolidé (Arrondissements dans le système corporatif seulement).

# About the data

https://donnees.montreal.ca/fr/dataset/dbdfbdba-0725-470d-a23e-da69dbedc4e6/resource/9682167b-f2cd-48aa-9848-798037c368b0/download/icu_20250821.json Îlots de chaleur 2025, Données Quebec,  Attribution (CC-BY 4.0), accessed 13/10/2026. 

https://donnees.montreal.ca/dataset/arbres/resource/64e28fe6-ef37-437a-972d-d1d3f1f7d891 Inventaire arbres publics - Fichier consolidé (Arrondissements dans le système corporatif seulement),Ville de Montréal., Creative Commons Attribution 4.0 International, accessed 13/10/2026.

https://www.donneesquebec.ca/recherche/dataset/vmtl-limites-administratives-agglomeration Limites administratives de l'agglomération de Montréal (arrondissements et villes liées),Ville de Montréal, Attribution (CC-BY 4.0) Attribution (CC-BY 4.0), accesses 13/10/2026
#Ai Disclosure 

Lane: Bring your own agent 

I Used Claude Pro to individualy go through each block and understand the code. Claude help adapt the code from lab 4 to fit my data and project objectives. Additionally to the skeleton from lab 4 I had claude write blocks to modify my data as well as add features to my website such as grouping the heat zones and trees per borough and only loading the trees when the respective borough is clicked. 


#After the demo

What is the map about: Trees and heat island effect. How trees can affect temperature. 
What do the darkest colours mean: Higher temperature. 
Basemap: © OpenStreetMap contributors.

## A3 feature: Temperature Graph 
For A3 I will add Graph, so that my reader can comapre heat data from different boroughs and click on teh different bars to zoom to the borough.
It has depth because it responds in both directions, you can click on the bar and it will zoom the the borough and if you click on the borough it can highlight the bar in the graph.
I will know it works when it displays heat data for all boroughs and clicking on a bar changes where we are zoomed in on the map.
My edge case is is the six boroughs with no public tree data (Outremont, Anjou, LaSalle, Montréal-Nord, Saint-Laurent and L’Île-Bizard–Sainte-Geneviève). Their bars must say “no tree data” instead of showing 0 trees per km², so a planner doesn’t read missing data as “this borough has no trees”. There should be no errors in the console.

Test 1. I will Click on Saint-Leonard on the graph. It passed
Expected: It will zoom to the borough allowing me to see heat zones and showing me the boroughs popup with tree and temperature data. 

Test 2. With the Saint-Leonard borough popup open, I will zoom out and click on annother borough. It passed
Expected: The heat zones will dissapear and the borough heat polygon will apear, when clickign on annother borough it's popup will show and the borough will be highlighted in the graph. 

Test 3. With the console open, I zoom to street level over Saint-Laurent, where the city has no public tree data. It passed
Expected: The heat zones show but there are no tree dots, and the status line explains that there is no public tree data for this area. No red errors in the console.


## Pre-flight report (Lab 7)
| Check | Result | What I did |
| --- | --- | --- |
| 1. Cold start | pass / fault: pass | fixed in commit "..." / known issue |
| 2. Read every label | pass | ... |
| 3. Ask twice | pass | ... |
| 4. The edge | pass| ... |
| 5. The data does not come | Fault | added new message box that shows what file is missing  |
| 6. On a phone (size view and my phone) | fault | changed the legend and dot size |
| 7. Mouse in my pocket | pass | ... |
| 8. Accessibility audit | pass | ... |


## Part 3: what I found, and one fix
Evidence: [Zoomed in and saw the heat island layer but not the trees, looked around before realizing they can zoom in more to find trees, did not notice the trees had popups. ; 3]
Severity: [2, The tester can see where the trees are physically but do not acess all teh information affecting their understanding of the map.]
My change: [I will add text on the website similar to the one explaining to zoom in and have popups telling users to click on the points for data when hovering over the points.]
Recheck: [Zoomed into the map and clicked on the tree points; better ]


#	What they did (evidence)	What I expected	Severity	Fix it? (yes, later, no)
1	Looked around the map and saw that in the layer selector the streets could not toggle off. 	Look around the site explore the different elements 	1	Yes
2	Zoomed in and saw the heat island layer but not the trees, looked around before realizing they can zoom in more to find trees, did not notice the trees had popups. 	Zoom into the map and display heat island and tree data 	2	yes
3	On the phone, the user used the borough drop-down menu to find the boroughs but did notice that clicking on the borough in the chart also highlighted the borough.	Clicks on either the borough in the chart or in the drop down menu 	2	yes
4	Zoomed in to map said that it is difficult to see the trees in heat zones of 28.3 to 30.3 °C due to colorblindness.	Zoom into the map and see the heat zones and trees	3	yes


What my map remembers? 
My map remembers points added to the map from useers. This is useful to my project as it allows planners to add points on the map to add missing tree data, identify points on the map where the trees are damages or have been removed and where it would be benificial to plant trees. My data is kept on northamerica-northeast1 (Montréal) servers using Firebase. Users are only able to clear their own points by selecting the pooint and clicking "delete my point" in the popup. This works the memory.js file, one thing I understand about it is once you press on "Add a point" your next click is registered in memory.js after that the next click goes back to normal.