import { cmsPage } from "@/lib/cms/cmsRoute";

const route = cmsPage("why-choose-us");
export const generateMetadata = route.generateMetadata;
export default route.Page;
