import { Canvas, Controls, InfoPanel, createSettingsStore } from "@taco/vis-commons";
import { registry, simulate } from "./attractors";
import MusicPanel from "./music/MusicPanel";

const store = createSettingsStore({ registry, defaultSystem: "lorenz" });

function App(){
    return (
      <>
        <Canvas store={store} simulate={simulate} />
        <Controls store={store} />
        <InfoPanel store={store} />
        <MusicPanel />
      </>
    );
}

export default App;
