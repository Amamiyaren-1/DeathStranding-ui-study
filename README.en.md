# Death Stranding UI Study · A Study of Interface Motion

[简体中文](README.md)

A mountain delivery terminal you operate in a browser.<br>
Drawing on the visual style of *Death Stranding*, the terminal brings changing weather outside the cargo bay,<br>
terrain projection, slope measurement and route planning into one sequence that connects the scene, interface and data.

![Grayridge relief projected over the open bay, with the seven-point southern route and its elevation profile](docs/media/grayridge.jpg)

[Watch *Grayridge* — 67 seconds, 1440p60](film/Grayridge.mp4) · [Browse the terminal source](ridge-relay/) · [Xeksenk motion studies](#research) · [Read the source credits](docs/SOURCES.md)

## Run the terminal

```sh
git clone https://github.com/Amamiyaren-1/DeathStranding-ui-study.git
cd DeathStranding-ui-study
python ridge-relay/tools/serve_preview.py
```

With the server running, [enter through the cargo bay](http://127.0.0.1:4173/ridge-relay/) or [open the map directly](http://127.0.0.1:4173/ridge-relay/?view=map). The terminal, both experiments, frame viewer and scan panel all run from the checked-in code and assets. For the film master and Blender scene, install Git LFS and run `git lfs pull` in the checkout.

| To do this | In the terminal |
| --- | --- |
| Call in timefall | Click the weather icon in the upper right and stay in the bay. The BT encounter starts after the rain settles. |
| Open the map | Click through the open doorway. On the map, click a patch of ground to read its height and eastward slope. |
| Mark a point or draw a route | Click **增加标记点** to place a marker. Click **绘制路线** to start a route, click successive points, then click the same control to finish. `M` and `R` are the keyboard shortcuts. |
| Inspect the southern valley | Drag to pan. Use the wheel or `+` / `−` to zoom. `Home` restores the initial view. |
| Move DHV Magellan | Hold `X` to open the berth chart. Select a destination, choose **启航**, then confirm departure. |

## Inside the cargo bay

The steel doorway stays in the foreground while cloud and mist move behind the mountain ridges. When timefall arrives, raindrops disturb the platform reflections. Thirteen wet black handprints cross the platform, pause on the steel floor inside, then recede through the doorway. The palms darken the floor beneath them. Light from outside catches a few knuckles.

![Daylight on the bay floor with clouds settling between the distant ridges](docs/media/the-bay.jpg)

| The switch to timefall | BT contact on the hatch plate |
| --- | --- |
| ![The sky darkens and rain begins beyond the stationary doorway](docs/media/timefall.gif) | ![Detail of wet black handprints landing in succession across the floor](docs/media/bt-contact.gif) |

Clicking the bay opens a different view of the same place. A cyan map appears in front of the doorway, the dial moves to the upper right, and the mountain relief takes its place below. The following loop shows the entry from the click through to the terminal.

![The click, cyan projection, moving dial and handoff to the delivery map](docs/media/map-projection.gif)

## Survey the ground and draw a route

Click across the bare rock and the snow line. The leader moves to each point while the small blue section is resampled from the terrain. In the still below, the selected ground is **1,972 m** high and slopes **+9.9°** to the east. The section spans **1.2 km**.

![Live terrain sampling and placement of a map marker](docs/media/slope-survey.gif)

![Terrain section for the selected ground with measured height and eastward slope](docs/media/slope-section.jpg)

The recorded route has seven points and runs **6.88 km**. Follow its turquoise line past the pass and down to C7 at **1,244 m**. Panning exposes the valley below the initial map extent. Each new point changes the profile on the right.

![Placing and connecting waypoints while moving through the southern valley](docs/media/southbound-route.gif)

The berth chart shares the terrain with the route editor. Holding `X` brings up the ship's manifest. Selecting another berth gives you a destination to confirm before returning to the map.

![Opening the berth chart, choosing a destination and confirming Magellan's departure](docs/media/magellan.gif)

## Grayridge

The short film follows one survey from the first view through the bay to the last look at C7. At **00:56.23**, the relief takes on a stippled blue surface. The terrain clears, the route stretches out into its measured elevation profile, and fine lines descend from that profile to the letters of **DEATH STRANDING**. The score is Low Roar's *Don't Be So Serious*.

![The C7 route leaving the terrain, becoming a profile, and resolving into the title](docs/media/route-to-title.gif)

![Final English title with GRAYRIDGE in the lower left](docs/media/end-title.jpg)

The [HyperFrames composition](film/index.html) uses the approved master for the recorded shots and stereo mix. The [route profile](film/assets/signal/survey.js) and [animated title](film/production/signal/title.js) remain editable. To open the timeline with Node.js installed, run `npx --yes hyperframes@0.10.15 preview film` from the repository root.

<a name="research"></a>

## Xeksenk’s moving interfaces

Xeksenk designed the screen graphics and motion for *记忆管理局* and *MEDA – ROLLBACK*. This project redrew one sequence from each work, frame by frame in Canvas. The readouts under the scan arc became records you can select and move between slots. The city map reveal became the entrance to a metro model you can follow down to the platform. The instrument in Grayridge’s upper-right corner also takes its timing from *MEDA*. Pause either reconstruction on a source frame to inspect its drawing layers. [Open the frame viewer](http://127.0.0.1:4173/studies/motion-reconstructions/?lang=en#bureau/948)

### The multi-target scan in *记忆管理局*

Watch the red title strip. It sweeps across roughly **1,062 pixels**, contracts to **386** on the next frame, then disappears as diagonal marks take over on the left. Farther into the shot, a figure flickers into view on the right and withdraws for a frame. When it returns, a dark cavity is visible in its chest. A row of bright nodes supports readouts at different angles underneath, leaving the centre open. [Original at 00:32–00:40.5](https://www.bilibili.com/video/BV1cht66pEwM/?t=32) · [8.5-second reconstruction with sound](docs/media/research/bureau-scan.mp4)

![The full scan reconstruction, from the wide red title strip through the hanging readouts to the figure and its yellow chest light](docs/media/research/bureau-scan.gif)

The left image is the complete draw at **39.500 seconds**. The centre isolates the nodes and hanging type. The right isolates the figure, chest light and tag. Each readout has its own projected baseline. The shell, chest cavity and tag appear on different frames. Switch off “Body scan” in the viewer to see exactly where the yellow core appears. [Inspect the layers at frame 948](http://127.0.0.1:4173/studies/motion-reconstructions/?lang=en#bureau/948)

[![The assembled frame, the suspended text drawn separately, and the figure with its chest light and tag](docs/media/research/scan-layers.jpg)](docs/media/research/scan-layers.jpg)

<details>
<summary>See the three consecutive frames of the title strip</summary>
<p><a href="docs/media/research/scan-onset.jpg"><img src="docs/media/research/scan-onset.jpg" alt="The same window at frames 782, 783 and 784, showing the width of the strip and the diagonal strokes that follow it"></a></p>
</details>

### The map reveal in *MEDA – ROLLBACK*

The old dial moves right, making room for amber dot-matrix lettering. A notched blue field flashes twice in place. Land appears, falls back to a rim and a few branches, then the city fills with fine roads. On the right, the hands and two slanted readouts keep moving. Land, roads, instruments and labels are drawn separately. The **112 frames retain the individual presentation times** of the reference recording. [Original from 00:04.53](https://www.bilibili.com/video/BV17VCrYtE1M/?t=4) · [Reconstruction with sound](docs/media/research/meda-map.mp4) · [Road drawing code](studies/motion-reconstructions/scenes/meda-map.js)

![The old dial yields to dot-matrix lettering, a notched blue field, sparse roads and finally a dense city network](docs/media/research/meda-map.gif)

These are consecutive frames. Frame **192** adds **104 cyan nodes**, each drawn with a separate core and halo. The same streets are visible one frame earlier and one frame later. The nodes flash just once. Pause on the middle frame and switch off “Cyan nodes” to see the streets underneath. [Step either side of frame 192](http://127.0.0.1:4173/studies/motion-reconstructions/?lang=en#meda/192)

[![The same city region at frames 191, 192 and 193 with the cyan nodes visible only in the middle frame](docs/media/research/map-pulse.jpg)](docs/media/research/map-pulse.jpg)

### Turning the scan into an interactive warning dial

The project added two interactions to the reconstructed screen. First, select a node below the arc. Selecting the cooling alert on the right makes the previous readout turn aside. The bright node carries its lettering and cyan tail into the left slot. The exchange takes **680 milliseconds**. Make another selection midway and both columns continue from their current positions. The three stills below follow one real selection. [Operate the scan panel](http://127.0.0.1:4173/studies/scan-panel/) · [Exchange logic](studies/scan-panel/exchange.js)

[![The cooling node is selected, the two readouts pass each other, and the selected readout settles into the left slot](docs/media/research/scan-exchange.jpg)](docs/media/research/scan-exchange.jpg)

Next, select **NAV** and drag the white node to the right along the arc. A strut reaches behind the main rail to a dial at the upper right. The cyan rim flashes. Two needles separate and expose a red wedge. The front lip hides the needle tips at the edge. Drag back to find the peak deviation of two divisions. In the timed edition, the messages arrive before the dial opens. The needles meet and the rim folds back while the underlying scan sound continues into the withdrawal. The rim and wedge entrance follow Xeksenk’s shot. The draggable samples, the two-needle reading and the closing sequence are extensions made here. [Original dial from 00:19](https://www.bilibili.com/video/BV1cht66pEwM/?t=19) · [Open the NAV control](http://127.0.0.1:4173/studies/scan-panel/#nav) · [Play the automatic warning](http://127.0.0.1:4173/studies/scan-panel/?cut=alert) · [Complete 10.5-second edition with sound](docs/media/research/nav-alert.mp4)

![A side dial opens at the upper right, its needles part around a red wedge, then meet again as the dial closes](docs/media/research/nav-alert.gif)

<details>
<summary>Inspect the rim, the two needles and the strut connection</summary>
<p><a href="docs/media/research/warning-dial.jpg"><img src="docs/media/research/warning-dial.jpg" alt="The live panel during a manual reading and a detail of the wedge between the needles behind the near lip"></a></p>
</details>

### Two experiments

**Experiment 1** preserves the early photographic interaction. Open the coastal map, select another site and return to the photographic view. The photograph, place name and field notes all follow the same selection. Browser Back returns to the previous map view. [Try it locally](http://127.0.0.1:4173/studies/experiment-01/) · [Source](studies/experiment-01/)

![Opening the chart from North Head, choosing a second station and returning to its photograph](docs/media/coastal-navigation.gif)

<details>
<summary>View the photographic page as a still</summary>
<p><a href="docs/media/coastal-plate.jpg"><img src="docs/media/coastal-plate.jpg" alt="A sea arch beside the field notes that describe it"></a></p>
</details>

**Experiment 2** applies the entrance from *MEDA* to a metro district. The boot sequence opens with a small instrument. After the amber “04”, a blue field notched at the harbour edge snaps on, with a frame of interruption. The ground falls back to its coast and Line 4 draws out through the district. The district map, station plan and 3D scene share an anchor on the same island platform. In the second loop the camera pushes in along Line 4. The station marker reaches its place on the detailed plan before the tracks and vaulted roof rise around it. [Try it locally](http://127.0.0.1:4173/studies/experiment-02/) · [Camera and projection](studies/experiment-02/projection.js)

![The metro map entrance, from the amber 04 through the notched blue field to the coast and rail line](docs/media/research/station-entry.gif)

![The district plan moves into the station as the camera lowers and the tracks, train, concourse and vault rise](docs/media/station-reconstruction.gif)

Move in on the cab and turn the view. A cool reflection slides across the windscreen facets while warm light stays inside the carriage windows. The depth buffer resolves the steel ribs and stairs. Transparent glass panes are sorted again as the viewing angle changes. Open the vault and the same two rails still lead back to the train. [Station renderer](studies/experiment-02/renderer.js) · [Full-station cutaway](docs/media/station-cutaway.jpg)

[![Two live views of the same train showing the warm windows, windscreen reflection, platform edge and stairs](docs/media/research/station-material.jpg)](docs/media/research/station-material.jpg)

### The instrument in the released Grayridge map

The move to the upper-right corner borrows a detail from the return to the wide dial in *MEDA*. The move takes about 0.7 seconds. The main dial travels first. The smaller disc trails behind, briefly lengthening the strut. Most of the scaling takes place during the **120 milliseconds** when the long hand changes direction. The `SYNC / 01` readout settles first. `RELAY / 02` follows its own branch **80 milliseconds** later as the map becomes interactive. The loop comes from the upper-right corner of the working terminal. [Original change of scale near 00:36](https://www.bilibili.com/video/BV17VCrYtE1M/?t=36) · [60 fps detail with sound](docs/media/research/dial-docking.mp4) · [Instrument drawing and timing](ridge-relay/meda-opening.js)

![The dial moves into the upper right, contracts as the hand turns and brings the two glass readouts to rest in sequence](docs/media/research/dial-docking.gif)

## Source material

Grayridge's fictional terrain uses USGS elevation data and NAIP aerial imagery. The cargo bay is a layered Blender scene. The project also studies material from *Death Stranding*, *Death Stranding 2: On the Beach* and Xeksenk's screen graphics. The credits identify the assets used in the terminal and film, including the original game's BT sound and hand texture. [Asset and reference credits](docs/SOURCES.md) · [Blender scene](ridge-relay/scene/grayridge-bay.blend) · [Terrain builder](ridge-relay/tools/build_relief.py)
