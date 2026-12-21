import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("become-a-partner");
export const generateMetadata = route.generateMetadata;
export default route.Page;
