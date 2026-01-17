// Hier startet die App

import "./views/sidebar-view.js";
import "./views/header-view.js";
import "./views/event-list-view.js";
import "./views/participant-list-view.js";
import "./views/tag-manager-view.js";
import "./views/detail-drawer-view.js";
import "./views/modal-dialog-view.js";

import { controller } from "./controller.js";

window.controller = controller;
controller.init();

// Ab jetzt übernimmt der Controller
