/**
 * Signpost Local portal: a static PagesJS template served at the site root.
 * All data is loaded client-side through the serverless functions in
 * src/functions/http/api (yext.ts and agent.ts), which keep the API key server-side.
 */
import * as React from "react";
import type { GetHeadConfig, GetPath, HeadConfig, Template, TemplateConfig, TemplateRenderProps } from "@yext/pages";
import App from "../components/demo/App";
import "../components/demo/demo.css";

export const config: TemplateConfig = {
  name: "index",
};

export const getPath: GetPath<TemplateRenderProps> = () => "index.html";

export const getHeadConfig: GetHeadConfig<TemplateRenderProps> = (): HeadConfig => ({
  title: "Signpost Local — Andy's Bakery",
  charset: "UTF-8",
  viewport: "width=device-width, initial-scale=1",
  tags: [
    { type: "meta", attributes: { name: "robots", content: "noindex, nofollow" } },
    { type: "link", attributes: { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "true" } },
    {
      type: "link",
      attributes: {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Source+Sans+3:wght@400;600;700&family=Roboto+Mono:wght@400;500&display=swap",
      },
    },
    { type: "link", attributes: { rel: "stylesheet", href: "https://fonts.googleapis.com/icon?family=Material+Icons" } },
  ],
});

const Portal: Template<TemplateRenderProps> = () => <App />;

export default Portal;
