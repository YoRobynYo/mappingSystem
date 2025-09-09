setup the css to compile the scss 
In the css folder add style.scss 
open a new terminal in the folder layout name (cd into mcp-layout)
sass css/style.scss css/style.css
this will link the style.scss with the css for the scss to run 

    in the terminal run :: 
cd mcp-layout 
then run 
npx sass src/modules/style.scss css/style.css --watch

then in a new terminal 
npm start ~ this will start the electron browser