import { Composition } from "remotion";
import { TimeTrackerPromo } from "./PromoVideo";

export const RemotionRoot = () => {
	return (
		<>
			<Composition
				id="TimeTrackerPromo"
				component={TimeTrackerPromo}
				durationInFrames={360}
				fps={30}
				width={1920}
				height={1080}
			/>
		</>
	);
};
