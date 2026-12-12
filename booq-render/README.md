# booq render engines

Two optional video engines render outside the booq backend, because they need heavy software.
The AI director engine needs nothing here: it only uses ffmpeg on the backend server.

Both engines are directed by the model the workspace uses: for every storyboard panel it chooses
the camera move, the cut, the text position and an accent colour. The engine then renders that plan.

Run them on a machine with at least 4 GB of free memory. They are off until you set the variable below
in the backend `.env`; with it unset, picking the engine fails with a message that says so.

## Remotion

1. Install Node 20 or newer on the render machine (the backend machine, or one the backend can reach by shared disk).
2. `cd booq-render/remotion && npm install`. The first render downloads a headless Chromium.
3. Set `REMOTION_DIR=/absolute/path/to/booq-render/remotion` in the backend `.env` and restart the backend.

## Blender

1. Install Blender 4.x (the headless `blender` program is enough).
2. Set `BLENDER_BIN=/absolute/path/to/blender` in the backend `.env` and restart the backend.

The backend runs these programs itself, so they must be installed on the machine that runs the backend,
or the backend must run on the render machine. Nothing here has been run on the production server yet.
