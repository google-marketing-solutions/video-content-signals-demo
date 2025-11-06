/**
 * @license Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

const path = require('path');

module.exports = {
  mode: 'production',
  entry: './src/index.js',
  output: {
    filename: 'vcsg.bundle.js',
    path: path.resolve(__dirname, 'dist'),
    library: 'VCSG_',
    libraryTarget: 'umd',
    publicPath: '/dist/'
  },
  devServer: {
    static: {
      directory: __dirname,
    },
    hot: true,
    open: true,
    port: 3000,
    devMiddleware: {
      writeToDisk: false
    }
  },
  module: {
    rules: [
      {
        test: /\.(bin)$/,
        type: 'asset/inline'
      },
      {
        test: /\.json$/,
        type: "json"
      }
    ]
  },
  resolve: {
    extensions: [".js", ".json"]
  },
  performance: {
    hints: false
  }
};
