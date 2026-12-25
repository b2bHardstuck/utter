import fs from 'fs';for(const f of fs.readdirSync('dist/assets'))if(/^ort-wasm.*\.(wasm|mjs)$/.test(f))fs.unlinkSync('dist/assets/'+f);console.log('post: removed duplicate runtime');
